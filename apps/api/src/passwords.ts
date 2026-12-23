import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify<string, Buffer, number, { N: number; r: number; p: number; maxmem: number }, Buffer>(scrypt);

/** OWASP's recommended scrypt settings. Kept in each hash, so they can change. */
const COST = { N: 2 ** 15, r: 8, p: 3 };
const LENGTH = 32;

const run = (password: string, salt: Buffer, { N, r, p }: typeof COST) =>
  derive(password.normalize('NFKC'), salt, LENGTH, { N, r, p, maxmem: 256 * N * r });

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await run(password, salt, COST);
  return ['scrypt', COST.N, COST.r, COST.p, salt.toString('base64'), key.toString('base64')].join('$');
}

/** Checked when nobody has that address, so the answer takes as long either way. */
const nobody = hashPassword(randomBytes(16).toString('hex'));

export async function passwordMatches(password: string, hash: string | null | undefined): Promise<boolean> {
  const [, N, r, p, salt, key] = (hash ?? (await nobody)).split('$');
  const found = await run(password, Buffer.from(salt, 'base64'), { N: Number(N), r: Number(r), p: Number(p) });
  return timingSafeEqual(found, Buffer.from(key, 'base64')) && Boolean(hash);
}
