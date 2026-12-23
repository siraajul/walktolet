import { LISTINGS } from '@walktolet/core/listings';

import { config } from './config';
import { migrate, sql } from './db';
import { addFlat } from './flats';
import { catchUp } from './search';

/**
 * Twelve sample flats for a database on this machine. Their owners have no
 * password, so nobody can sign in as one.
 */
if (config.production || !/@(127\.0\.0\.1|localhost)[:/]/.test(config.databaseUrl)) {
  throw new Error('Sample flats only go into a database on this machine.');
}

/** Days since each was confirmed. Past 21, somebody should ring the owner. */
const CONFIRMED_DAYS_AGO = [2, 34, 5, 0, 27, 12, 41, 8, 1, 19, 63, 4];
const OWNERS = 5;

await migrate();
const [{ count }] = await sql<{ count: number }[]>`select count(*)::int as count from listings`;
if (count) {
  console.log(`There are already ${count} flats here, so nothing was added.`);
} else {
  const owners = await sql<{ id: string }[]>`
    insert into accounts (email, name)
    select 'owner' || n || '@sample.invalid', 'Sample owner ' || n from generate_series(1, ${OWNERS}) n
    on conflict (email) do update set name = excluded.name returning id`;

  for (const [index, listing] of LISTINGS.entries()) {
    const id = await addFlat(owners[index % OWNERS].id, { ...listing, contact: listing.contact.replace('+88', '') });
    await sql`
      update listings
         set confirmed_at = now() - ${CONFIRMED_DAYS_AGO[index]} * interval '1 day',
             status = ${index === 8 ? 'rented' : 'available'}
       where id = ${id}`;
  }
  console.log(`Added ${LISTINGS.length} sample flats.`);
}
await catchUp();
await sql.end();
