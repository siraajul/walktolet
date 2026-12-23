import type { Session } from '@walktolet/core/api';
import Constants from 'expo-constants';
import { Platform, TurboModuleRegistry } from 'react-native';

import { readJson, removeKey, writeJson } from '@/lib/storage';

/** Mobile data in a stairwell is slow. Past this it is not coming. */
const PATIENCE_MS = 15_000;

/** Where this JavaScript came from: in development, the computer running Metro. */
function metroHost(): string | undefined {
  const source = TurboModuleRegistry.get('SourceCode')?.getConstants?.() as { scriptURL?: string } | undefined;
  return source?.scriptURL?.match(/^https?:\/\/([^:/]+)/)?.[1];
}

/**
 * A release is told where the API is in app.json. In development the API runs
 * on the same computer as Metro.
 */
function address(): string {
  const set = Constants.expoConfig?.extra?.apiUrl as string | undefined;
  if (set) return set.replace(/\/$/, '');

  const host = __DEV__ ? metroHost() : undefined;
  if (!host) return '';
  // An emulator's localhost is the emulator. This is its name for the computer.
  const here = host === 'localhost' || host === '127.0.0.1';
  return `http://${here && Platform.OS === 'android' ? '10.0.2.2' : host}:4000`;
}

const API = address();

const SESSION_KEY = 'session';
let session = readJson<Session | null>(SESSION_KEY, null);

/** Who is signed in, known before the first request answers. */
export const currentSession = () => session;

export function keepSession(next: Session | null) {
  session = next;
  if (next) writeJson(SESSION_KEY, next);
  else removeKey(SESSION_KEY);
}

/** The server answered, and the answer was no. Its message is written for people. */
export class Refused extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

export async function request<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  if (!API) throw new Error('Network: extra.apiUrl is not set in app.json');

  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), PATIENCE_MS);
  try {
    const response = await fetch(`${API}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(session ? { Authorization: `Bearer ${session.token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: stop.signal,
    });
    const text = await response.text();
    if (response.ok) return (text ? JSON.parse(text) : undefined) as T;

    // A proxy in front of the API answers in HTML. Nobody needs to read that.
    let message = '';
    try {
      message = (JSON.parse(text) as { error?: string }).error ?? '';
    } catch {}
    throw new Refused(response.status, message);
  } finally {
    clearTimeout(timer);
  }
}
