import { randomBytes } from 'node:crypto';

import { migrate, sql } from './db';
import { hashPassword } from './passwords';

/**
 * npm run make-admin -- someone@example.com
 *
 * Makes an account an admin and gives it a new password, shown once. The
 * password is always new: whoever had the account before may not be them.
 */
const email = process.argv[2]?.trim().toLowerCase();
if (!email?.includes('@')) {
  console.error('Whose account? npm run make-admin -- someone@example.com');
  process.exit(1);
}

await migrate();
const password = randomBytes(12).toString('base64url');
const [{ id }] = await sql<{ id: string }[]>`
  insert into accounts (email, name, password_hash, is_admin)
  values (${email}, ${email.split('@')[0]}, ${await hashPassword(password)}, true)
  on conflict (email) do update set password_hash = excluded.password_hash, is_admin = true returning id`;
await sql`delete from sessions where account_id = ${id}`;
console.log(`${email} is an admin. Password, shown only now: ${password}`);
await sql.end();
