import { getConnInfo } from '@hono/node-server/conninfo';
import { CHANGES, type Mine, type Owner, type RecordEntry, type SavedSearch } from '@walktolet/core/api';
import { type Context, Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { createMiddleware } from 'hono/factory';
import { HTTPException } from 'hono/http-exception';
import postgres from 'postgres';
import { z } from 'zod';

import { type Caller, callerFrom, signIn, signInWithGoogle, signOut, signUp, toPerson } from './auth';
import { config } from './config';
import { sql } from './db';
import { addFlat, changeFlat, everyFlat, flatsOwnedBy, oneFlat, removeFlat } from './flats';
import { limit } from './limits';
import { addPhoto, deletePhotos, signUpload } from './photos';
import { Problem } from './problem';
import { catchUpSoon, searchFlats } from './search';

type Env = { Variables: { caller: Caller | null; token: string } };

const tenantType = z.enum(['family', 'bachelor', 'any']);
const lat = z.number().min(-90).max(90);
const lng = z.number().min(-180).max(180);
const email = z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address.'));
const password = z.string().min(8, 'Use at least 8 characters for the password.').max(200);
const phone = z.string().regex(/^01\d{9}$/, 'Enter an 11-digit mobile number.');

const newFlat = z.object({
  title: z.string().trim().min(4).max(120),
  area: z.string().trim().min(1).max(80),
  rent: z.int().min(1000).max(1_000_000),
  beds: z.int().min(1).max(20),
  baths: z.int().min(1).max(20),
  sizeSqft: z.union([z.literal(0), z.int().min(50).max(20_000)]),
  tenantType,
  availableFrom: z.union([z.literal(''), z.iso.date()]),
  contact: z.string().regex(/^\d{11}$/),
  lat,
  lng,
  advanceMonths: z.int().min(0).max(12).optional(),
  serviceCharge: z.int().min(0).max(1_000_000).optional(),
  floor: z.string().trim().max(40).optional(),
});

const newAlert = z.object({
  label: z.string().trim().min(1).max(120),
  lat,
  lng,
  radiusM: z.int().min(100).max(20_000),
  maxRent: z.int().positive().max(10_000_000).optional(),
  minBeds: z.int().min(1).max(20).optional(),
  tenantType: tenantType.optional(),
});

const number = (inner: z.ZodType<number, number>) => z.string().min(1).transform(Number).pipe(inner).optional();
const flatSearch = z.object({
  q: z.string().trim().max(100).optional(),
  tenantType: tenantType.optional(),
  maxRent: number(z.number().positive().max(10_000_000)),
  minBeds: number(z.int().min(0).max(20)),
  lowAdvance: z.literal('true').transform(() => true).optional(),
  lat: number(lat),
  lng: number(lng),
  km: number(z.number().positive().max(50)),
  limit: number(z.int().min(1).max(1000)),
});

async function body<T>(c: Context, shape: z.ZodType<T>): Promise<T> {
  const json: unknown = await c.req.json().catch(() => null);
  const result = shape.safeParse(json);
  if (result.success) return result.data;
  // Our own sentences are worth passing on. The library's are for programmers.
  const message = result.error.issues[0]?.message ?? '';
  throw new Problem(400, /^(Enter|Use) /.test(message) ? message : 'Something in that was not filled in right.');
}

function id(c: Context): string {
  const value = c.req.param('id') ?? '';
  if (!z.uuid().safeParse(value).success) throw new Problem(404, 'That flat is no longer here.');
  return value;
}

function ip(c: Context): string {
  // The last address is the one our own proxy wrote; earlier ones can be made up.
  const forwarded = config.trustProxy && c.req.header('x-forwarded-for')?.split(',').at(-1)?.trim();
  if (forwarded) return forwarded;
  try {
    return getConnInfo(c).remote.address ?? 'unknown';
  } catch {
    return 'unknown';
  }
}

const signedIn = createMiddleware<Env & { Variables: { caller: Caller } }>(async (c, next) => {
  if (!c.get('caller')) throw new Problem(401, 'Sign in first.');
  await next();
});

const adminOnly = createMiddleware<Env & { Variables: { caller: Caller } }>(async (c, next) => {
  const caller = c.get('caller');
  if (!caller) throw new Problem(401, 'Sign in first.');
  // A phone's long session is not enough, even an admin's own phone.
  if (!caller.isAdmin || !caller.forAdmin) throw new Problem(403, 'That account is not an admin.');
  await next();
});

/** Guesses are counted per address in auth.ts; this stops one machine trying many. */
const slowDown = createMiddleware(async (c, next) => {
  limit(`machine:${ip(c)}`, 100);
  await next();
});

export const app = new Hono<Env>();

app.use(bodyLimit({ maxSize: 32 * 1024 }));
app.use(async (c, next) => {
  const token = c.req.header('authorization')?.match(/^Bearer ([\w-]{20,100})$/)?.[1] ?? '';
  c.set('token', token);
  c.set('caller', token ? await callerFrom(token) : null);
  await next();
  // Answers differ by who asks, so nothing in between may keep one.
  if (token) c.header('Cache-Control', 'private, no-store');
});

app.onError((failure, c) => {
  if (failure instanceof Problem) return c.json({ error: failure.message }, failure.status);
  if (failure instanceof HTTPException) return c.json({ error: failure.message }, failure.status);
  if (failure instanceof postgres.PostgresError && failure.constraint_name === 'accounts_phone_key') {
    return c.json({ error: 'Another account already uses that number.' }, 409);
  }
  console.error(failure);
  return c.json({ error: 'Something went wrong. Try again.' }, 500);
});
app.notFound((c) => c.json({ error: 'Nothing here.' }, 404));

app.get('/health', async (c) => {
  await sql`select 1`;
  return c.json({ ok: true });
});

// Accounts

app.post('/auth/sign-up', slowDown, async (c) => {
  const form = await body(c, z.object({ name: z.string().trim().min(2, 'Enter your name.').max(80), email, password }));
  return c.json(await signUp(form.name, form.email, form.password), 201);
});

const credentials = z.object({ email, password: z.string().min(1).max(200) });

app.post('/auth/sign-in', slowDown, async (c) => {
  const form = await body(c, credentials);
  return c.json(await signIn(form.email, form.password));
});

app.post('/auth/google', slowDown, async (c) => {
  const { accessToken } = await body(c, z.object({ accessToken: z.string().min(10).max(4096) }));
  return c.json(await signInWithGoogle(accessToken));
});

app.post('/auth/sign-out', async (c) => {
  await signOut(c.get('token'));
  return c.body(null, 204);
});

// Flats

app.get('/flats', async (c) => {
  const search = flatSearch.safeParse(c.req.query());
  if (!search.success) throw new Problem(400, 'That search did not make sense.');
  return c.json(await searchFlats(search.data));
});

app.get('/flats/:id', async (c) => {
  const flat = await oneFlat(id(c), c.get('caller')?.id ?? null);
  if (!flat) throw new Problem(404, 'That flat is no longer here.');
  return c.json(flat);
});

app.post('/flats', signedIn, async (c) => {
  const added = await addFlat(c.get('caller').id, await body(c, newFlat));
  await catchUpSoon();
  return c.json({ id: added }, 201);
});

app.patch('/flats/:id', signedIn, async (c) => {
  const { change } = await body(c, z.object({ change: z.enum(['confirmed', 'rented', 'available']) }));
  await changeFlat(sql, id(c), c.get('caller').id, change);
  await catchUpSoon();
  return c.body(null, 204);
});

app.delete('/flats/:id', signedIn, async (c) => {
  const { keys } = await removeFlat(sql, id(c), c.get('caller').id);
  await catchUpSoon();
  void deletePhotos(keys);
  return c.body(null, 204);
});

app.post('/flats/:id/photos/sign', signedIn, async (c) => c.json(await signUpload(id(c), c.get('caller').id)));

app.post('/flats/:id/photos', signedIn, async (c) => {
  const key = z.string().max(200).regex(/^listings\/[\w/-]+\.jpg$/);
  const { objectKey, thumbKey } = await body(c, z.object({ objectKey: key, thumbKey: key }));
  await addPhoto(id(c), c.get('caller').id, objectKey, thumbKey);
  return c.body(null, 204);
});

// The person asking

type AlertRow = Omit<SavedSearch, 'maxRent' | 'minBeds' | 'tenantType' | 'createdAt'> & {
  maxRent: number | null;
  minBeds: number | null;
  tenantType: SavedSearch['tenantType'] | null;
  createdAt: Date;
};
const toAlert = (row: AlertRow): SavedSearch => ({
  id: row.id,
  label: row.label,
  lat: row.lat,
  lng: row.lng,
  radiusM: row.radiusM,
  maxRent: row.maxRent ?? undefined,
  minBeds: row.minBeds ?? undefined,
  tenantType: row.tenantType ?? undefined,
  createdAt: row.createdAt.toISOString(),
});

app.get('/me', signedIn, async (c) => {
  const caller = c.get('caller');
  const [flats, saved, alerts] = await Promise.all([
    flatsOwnedBy(caller.id),
    sql<{ listingId: string }[]>`
      select listing_id from saved_listings where account_id = ${caller.id} order by saved_at desc`,
    sql<AlertRow[]>`select * from alerts where account_id = ${caller.id} order by created_at desc`,
  ]);
  const mine: Mine = {
    account: toPerson(caller),
    flats,
    saved: saved.map(({ listingId }) => listingId),
    alerts: alerts.map(toAlert),
  };
  return c.json(mine);
});

app.patch('/me', signedIn, async (c) => {
  const caller = c.get('caller');
  const patch = await body(
    c,
    z.object({
      name: z.string().trim().min(2, 'Enter your name.').max(80).optional(),
      phone: z.union([z.literal(''), phone]).optional(),
    })
  );
  const [row] = await sql<Caller[]>`
    update accounts set name = ${patch.name ?? caller.name}, phone = ${(patch.phone ?? caller.phone) || null}
     where id = ${caller.id} returning *`;
  return c.json(toPerson(row));
});

app.put('/me/saved/:id', signedIn, async (c) => {
  const [flat] = await sql`select 1 from listings where id = ${id(c)}`;
  if (!flat) throw new Problem(404, 'That flat is no longer here.');
  await sql`insert into saved_listings (account_id, listing_id) values (${c.get('caller').id}, ${id(c)}) on conflict do nothing`;
  return c.body(null, 204);
});

app.delete('/me/saved/:id', signedIn, async (c) => {
  await sql`delete from saved_listings where account_id = ${c.get('caller').id} and listing_id = ${id(c)}`;
  return c.body(null, 204);
});

app.post('/me/alerts', signedIn, async (c) => {
  const alert = await body(c, newAlert);
  const [{ count }] = await sql<{ count: number }[]>`
    select count(*)::int as count from alerts where account_id = ${c.get('caller').id}`;
  if (count >= 50) throw new Problem(400, 'You have 50 alerts already. Remove one first.');
  const [row] = await sql<AlertRow[]>`
    insert into alerts (account_id, label, lat, lng, radius_m, max_rent, min_beds, tenant_type)
    values (${c.get('caller').id}, ${alert.label}, ${alert.lat}, ${alert.lng}, ${alert.radiusM},
            ${alert.maxRent ?? null}, ${alert.minBeds ?? null}, ${alert.tenantType ?? null})
    returning *`;
  return c.json(toAlert(row), 201);
});

app.delete('/me/alerts/:id', signedIn, async (c) => {
  await sql`delete from alerts where account_id = ${c.get('caller').id} and id = ${id(c)}`;
  return c.body(null, 204);
});

// The dashboard

app.post('/admin/sign-in', slowDown, async (c) => {
  const form = await body(c, credentials);
  return c.json(await signIn(form.email, form.password, 'admin'));
});

app.use('/admin/*', adminOnly);

app.get('/admin/me', (c) => c.json(toPerson(c.get('caller')!)));

app.get('/admin/flats', async (c) => c.json(await everyFlat()));

/** Only people who advertise. Who is hunting for a flat is nobody's business. */
app.get('/admin/owners', async (c) => {
  const rows = await sql<Owner[]>`
    select a.id, a.name, coalesce(a.phone, '') as phone, a.created_at as joined_at
      from accounts a where exists (select 1 from listings where owner_id = a.id)
     order by a.created_at`;
  return c.json(rows);
});

app.get('/admin/record', async (c) => {
  const rows = await sql<RecordEntry[]>`
    select r.id::text, r.change, r.title, r.at, coalesce(a.email, 'a former admin') as by
      from admin_actions r left join accounts a on a.id = r.admin_id
     order by r.id desc limit 200`;
  return c.json(rows);
});

/** The change and the note of who made it are saved together, or not at all. */
app.post('/admin/flats/:id', async (c) => {
  const { change } = await body(c, z.object({ change: z.enum(CHANGES) }));
  const flatId = id(c);
  const keys = await sql.begin(async (tx) => {
    const done =
      change === 'removed'
        ? await removeFlat(tx, flatId, null)
        : { ...(await changeFlat(tx, flatId, null, change)), keys: [] as string[] };
    await tx`
      insert into admin_actions (admin_id, change, listing_id, title)
      values (${c.get('caller')!.id}, ${change}, ${flatId}, ${done.title})`;
    return done.keys;
  });
  await catchUpSoon();
  void deletePhotos(keys);
  return c.body(null, 204);
});
