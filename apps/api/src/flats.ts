import type { Flat, NewFlat } from '@walktolet/core/api';

import { config } from './config';
import { type Db, sql } from './db';
import { Problem } from './problem';

type Row = Omit<Flat, 'photo' | 'floor'> & { floor: string | null; objectKey: string | null; thumbKey: string | null };

/** A flat on its building's pin, with its first photo. */
const columns = sql`
  l.id, l.title, b.area, l.rent, l.beds, l.baths, coalesce(l.size_sqft, 0) as size_sqft,
  l.tenant_type, coalesce(l.available_from::text, '') as available_from, l.contact,
  b.lat, b.lng, l.advance_months, l.service_charge, l.confirmed_at, l.floor,
  l.owner_id, l.status, l.created_at, p.object_key, p.thumb_key`;

const tables = sql`
  listings l
  join buildings b on b.id = l.building_id
  left join lateral (
    select object_key, thumb_key from listing_photos where listing_id = l.id order by created_at limit 1
  ) p on true`;

function toFlat({ objectKey, thumbKey, floor, ...row }: Row): Flat {
  return {
    ...row,
    floor: floor ?? undefined,
    photo:
      config.photosUrl && objectKey && thumbKey
        ? { full: `${config.photosUrl}/${objectKey}`, thumb: `${config.photosUrl}/${thumbKey}` }
        : undefined,
  };
}

export async function flatsOwnedBy(accountId: string): Promise<Flat[]> {
  const rows = await sql<Row[]>`select ${columns} from ${tables} where l.owner_id = ${accountId} order by l.created_at desc`;
  return rows.map(toFlat);
}

/** Every flat with its owner's name, the longest unconfirmed first. For admins. */
export async function everyFlat() {
  const rows = await sql<(Row & { ownerName: string })[]>`
    select ${columns}, coalesce(nullif(a.name, ''), 'No name') as owner_name
      from ${tables} join accounts a on a.id = l.owner_id
     order by l.confirmed_at, l.id`;
  return rows.map((row) => ({ ...toFlat(row), ownerName: row.ownerName }));
}

/** Open flats by id, in the order asked for. Rented and removed ones drop out. */
export async function openFlats(ids: string[]): Promise<Flat[]> {
  if (!ids.length) return [];
  const rows = await sql<Row[]>`select ${columns} from ${tables} where l.status = 'available' and l.id = any(${ids}::uuid[])`;
  const found = new Map(rows.map((row) => [row.id, toFlat(row)]));
  return ids.flatMap((id) => found.get(id) ?? []);
}

/** An open flat for anyone, or any flat for its owner. */
export async function oneFlat(id: string, accountId: string | null): Promise<Flat | null> {
  const [row] = await sql<Row[]>`
    select ${columns} from ${tables}
     where l.id = ${id} and (l.status = 'available' or l.owner_id = ${accountId})`;
  return row ? toFlat(row) : null;
}

/** Two pins closer than this, about five metres, are the same gate. */
const SAME_GATE = 0.00005;

export async function addFlat(accountId: string, flat: NewFlat): Promise<string> {
  return sql.begin(async (tx) => {
    // Same gate, another flat: one building, so the map shows one pin. The
    // lock stops two quick taps on "publish" from making two.
    await tx`select id from accounts where id = ${accountId} for update`;
    const [near] = await tx<{ id: string }[]>`
      select id from buildings
       where owner_id = ${accountId}
         and abs(lat - ${flat.lat}) < ${SAME_GATE} and abs(lng - ${flat.lng}) < ${SAME_GATE}
       limit 1`;
    const [building] = near
      ? [near]
      : await tx<{ id: string }[]>`
          insert into buildings (owner_id, area, lat, lng)
          values (${accountId}, ${flat.area}, ${flat.lat}, ${flat.lng}) returning id`;

    const [{ id }] = await tx<{ id: string }[]>`
      insert into listings (
        building_id, owner_id, title, rent, beds, baths, size_sqft, tenant_type,
        advance_months, service_charge, floor, contact, available_from
      ) values (
        ${building.id}, ${accountId}, ${flat.title}, ${flat.rent}, ${flat.beds}, ${flat.baths},
        ${flat.sizeSqft || null}, ${flat.tenantType}, ${flat.advanceMonths ?? 0}, ${flat.serviceCharge ?? 0},
        ${flat.floor || null}, ${flat.contact}, ${flat.availableFrom || null}
      ) returning id`;
    return id;
  });
}

const gone = () => new Problem(404, 'That flat is no longer here.');

/** `mine` limits a change to the caller's own flats; admins pass null. */
const ownedBy = (mine: string | null) => (mine ? sql`and owner_id = ${mine}` : sql``);

export async function changeFlat(
  db: Db,
  id: string,
  mine: string | null,
  change: 'confirmed' | 'rented' | 'available'
): Promise<{ title: string }> {
  const [row] = await db<{ title: string }[]>`
    update listings set ${
      change === 'rented' ? sql`status = 'rented'` : sql`status = 'available', confirmed_at = now()`
    } where id = ${id} ${ownedBy(mine)} returning title`;
  if (!row) throw gone();
  return row;
}

/** Returns the photo keys too, for the caller to delete once this commits. */
export async function removeFlat(db: Db, id: string, mine: string | null): Promise<{ title: string; keys: string[] }> {
  const photos = await db<{ objectKey: string; thumbKey: string }[]>`
    select object_key, thumb_key from listing_photos where listing_id = ${id}`;
  const [row] = await db<{ title: string }[]>`
    delete from listings where id = ${id} ${ownedBy(mine)} returning title`;
  if (!row) throw gone();
  return { title: row.title, keys: photos.flatMap(({ objectKey, thumbKey }) => [objectKey, thumbKey]) };
}
