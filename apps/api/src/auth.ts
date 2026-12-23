import { createHash, randomBytes } from 'node:crypto';

import type { Person, Session } from '@walktolet/core/api';

import { config } from './config';
import { sql } from './db';
import { forgive, limit } from './limits';
import { hashPassword, passwordMatches } from './passwords';
import { Problem } from './problem';

/** A phone stays signed in between flat hunts. A dashboard should not. */
const DAYS = { app: 90, admin: 0.5 } as const;

const TRIES_PER_ADDRESS = 10;

type AccountRow = {
  id: string;
  name: string;
  phone: string | null;
  email: string;
  pictureUrl: string | null;
  googleId: string | null;
  passwordHash: string | null;
  emailVerified: boolean;
  isAdmin: boolean;
  createdAt: Date;
};

/** Whoever is asking, and whether they signed in at the dashboard. */
export type Caller = AccountRow & { forAdmin: boolean };

export const toPerson = (row: AccountRow): Person => ({
  id: row.id,
  name: row.name,
  phone: row.phone ?? '',
  email: row.email,
  picture: row.pictureUrl ?? undefined,
  provider: row.googleId ? 'google' : 'email',
  createdAt: row.createdAt.toISOString(),
});

const hashOf = (token: string) => createHash('sha256').update(token).digest();

async function startSession(account: AccountRow, where: keyof typeof DAYS): Promise<Session> {
  const token = randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + DAYS[where] * 86_400_000);
  await sql`delete from sessions where expires_at < now()`;
  await sql`
    insert into sessions (token_hash, account_id, for_admin, expires_at)
    values (${hashOf(token)}, ${account.id}, ${where === 'admin'}, ${expires})`;
  return { token, account: toPerson(account) };
}

export async function callerFrom(token: string): Promise<Caller | null> {
  const [row] = await sql<Caller[]>`
    select a.*, s.for_admin from sessions s join accounts a on a.id = s.account_id
     where s.token_hash = ${hashOf(token)} and s.expires_at > now()`;
  return row ?? null;
}

export async function signUp(name: string, email: string, password: string): Promise<Session> {
  const [account] = await sql<AccountRow[]>`
    insert into accounts (name, email, password_hash)
    values (${name}, ${email}, ${await hashPassword(password)})
    on conflict (email) do nothing returning *`;
  if (!account) throw new Problem(409, 'That email already has an account. Sign in instead.');
  return startSession(account, 'app');
}

export async function signIn(email: string, password: string, where: keyof typeof DAYS = 'app'): Promise<Session> {
  const key = `address:${email}`;
  limit(key, TRIES_PER_ADDRESS);

  const [account] = await sql<AccountRow[]>`select * from accounts where email = ${email}`;
  if (!(await passwordMatches(password, account?.passwordHash))) {
    throw new Problem(401, 'That email and password do not match.');
  }
  forgive(key);
  if (where === 'admin' && !account.isAdmin) throw new Problem(403, 'That account is not an admin.');
  return startSession(account, where);
}

export const signOut = (token: string) => sql`delete from sessions where token_hash = ${hashOf(token)}`;

type GoogleSays = { id: string; email: string; name?: string; picture?: string };

/**
 * Asks Google who a token belongs to, and that it was made for this app.
 * Without the second check, any other app a person signs in to could use the
 * token it was given to sign in here as them.
 */
async function askGoogle(accessToken: string): Promise<GoogleSays> {
  const refused = new Problem(401, 'Google did not confirm that sign-in. Try again.');
  const ask = (url: string, headers?: Record<string, string>) =>
    fetch(url, { headers, signal: AbortSignal.timeout(8000) }).catch(() => {
      throw new Problem(502, 'Google did not answer. Try again.');
    });

  const check = await ask(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`);
  if (!check.ok) throw refused;
  const token = (await check.json()) as { aud?: string; sub?: string; email?: string; email_verified?: string | boolean };
  if (!token.aud || !config.googleClientIds.includes(token.aud)) throw refused;
  if (!token.sub || !token.email || String(token.email_verified) !== 'true') throw refused;

  const about = await ask('https://www.googleapis.com/oauth2/v3/userinfo', { Authorization: `Bearer ${accessToken}` });
  const profile = about.ok ? ((await about.json()) as { name?: string; picture?: string }) : {};
  return { id: token.sub, email: token.email.toLowerCase(), name: profile.name, picture: profile.picture };
}

export async function signInWithGoogle(accessToken: string): Promise<Session> {
  const google = await askGoogle(accessToken);

  const account = await sql.begin(async (tx) => {
    const [known] = await tx<AccountRow[]>`select * from accounts where google_id = ${google.id}`;
    if (known) return known;

    const [same] = await tx<AccountRow[]>`select * from accounts where email = ${google.email} for update`;
    if (!same) {
      const [created] = await tx<AccountRow[]>`
        insert into accounts (email, email_verified, google_id, name, picture_url)
        values (${google.email}, true, ${google.id}, ${google.name ?? google.email.split('@')[0]}, ${google.picture ?? null})
        returning *`;
      return created;
    }

    // Anybody can sign up with an address that is not theirs and wait for its
    // owner. Google has now proved whose it is, so a password set before that
    // stops working, along with every session it opened.
    if (!same.emailVerified) await tx`delete from sessions where account_id = ${same.id}`;
    const [joined] = await tx<AccountRow[]>`
      update accounts
         set google_id = ${google.id},
             password_hash = case when email_verified then password_hash end,
             email_verified = true,
             picture_url = coalesce(picture_url, ${google.picture ?? null})
       where id = ${same.id} returning *`;
    return joined;
  });

  return startSession(account, 'app');
}
