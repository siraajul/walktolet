import 'server-only';

import type { AdminFlat, Change, Owner, Person, RecordEntry, Session } from '@walktolet/core/api';
import { isStale } from '@walktolet/core/listings';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

const COOKIE = 'desk';

/** As long as the API keeps a dashboard session. */
const HOURS = 12;

const production = process.env.NODE_ENV === 'production';
const apiUrl = process.env.API_URL ?? (production ? undefined : 'http://localhost:4000');

/** Something the API said, in words fit to show. */
export class Refused extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

async function ask<T>(method: string, path: string, { token, body }: { token?: string; body?: unknown } = {}): Promise<T> {
  if (!apiUrl) throw new Error('API_URL is not set');
  const response = await fetch(`${apiUrl}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 204) return undefined as T;
  const data = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok) throw new Refused(response.status, data?.error ?? 'The server did not answer.');
  return data as T;
}

/**
 * Asks as the admin at the desk. The API decides, every time, whether they
 * still are one; all this does is send anybody else to the sign-in page.
 */
async function askAsAdmin<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) redirect('/sign-in');
  try {
    return await ask<T>(method, path, { token, body });
  } catch (failure) {
    if (failure instanceof Refused && (failure.status === 401 || failure.status === 403)) redirect('/sign-in');
    throw failure;
  }
}

export async function openDesk(email: string, password: string) {
  const { token } = await ask<Session>('POST', '/admin/sign-in', { body: { email, password } });
  // Scripts on the page can never read it, and no other site can send it along.
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: production,
    path: '/',
    maxAge: HOURS * 3600,
  });
}

export async function closeDesk() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  jar.delete(COOKIE);
  // Signed out here either way. The API's copy expires by itself if it is away.
  if (token) await ask('POST', '/auth/sign-out', { token }).catch(() => {});
}

export const whoIsIn = cache(() => askAsAdmin<Person>('GET', '/admin/me'));
export const getOwners = cache(() => askAsAdmin<Owner[]>('GET', '/admin/owners'));
export const getRecord = cache(() => askAsAdmin<RecordEntry[]>('GET', '/admin/record'));

/** Every flat, the longest unconfirmed first. */
export const getFlats = cache(() => askAsAdmin<AdminFlat[]>('GET', '/admin/flats'));

export const isOpen = (flat: AdminFlat) => flat.status !== 'rented';
export const needsCall = (flat: AdminFlat) => isOpen(flat) && isStale(flat);

export const changeFlat = (id: string, change: Change) =>
  askAsAdmin<void>('POST', `/admin/flats/${encodeURIComponent(id)}`, { change });
