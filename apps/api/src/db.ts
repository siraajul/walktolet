import { readdir, readFile } from 'node:fs/promises';

import postgres from 'postgres';

import { config } from './config';

/** Columns arrive in camelCase, so a row is already the shape clients get. */
export const sql = postgres(config.databaseUrl, {
  transform: { column: { from: postgres.toCamel } },
  onnotice: () => {},
  connection: { application_name: 'walktolet-api' },
});

/** Everything that can run a query: the pool, or one transaction on it. */
export type Db = postgres.Sql | postgres.TransactionSql;

const FOLDER = new URL('../migrations/', import.meta.url);

/**
 * Runs each file in migrations/ once, in order. A migration and the note that
 * it ran commit together, and the lock keeps two servers from racing.
 */
export async function migrate(): Promise<string[]> {
  const files = (await readdir(FOLDER)).filter((name) => name.endsWith('.sql')).sort();

  return sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(7255)`;
    await tx`create table if not exists migrations (name text primary key, ran_at timestamptz not null default now())`;
    const done = new Set((await tx<{ name: string }[]>`select name from migrations`).map(({ name }) => name));

    const ran: string[] = [];
    for (const name of files) {
      if (done.has(name)) continue;
      await tx.unsafe(await readFile(new URL(name, FOLDER), 'utf8')).simple();
      await tx`insert into migrations (name) values (${name})`;
      ran.push(name);
    }
    return ran;
  });
}
