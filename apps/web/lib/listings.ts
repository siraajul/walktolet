import 'server-only';

import type { Flat, FlatSearch } from '@walktolet/core/api';
import { LISTINGS } from '@walktolet/core/listings';

export type { Flat };

/**
 * `sample` only ever happens in development. A renter must not be sent across
 * the city to a flat that is not real, so a live site that cannot reach the
 * server says so instead.
 */
export type Source = 'live' | 'sample' | 'down';
export type Flats = { flats: Flat[]; source: Source };

/** How many seconds a page may be behind. A flat can go within the hour. */
const FRESH_FOR = 60;

const development = process.env.NODE_ENV === 'development';
const apiUrl = process.env.API_URL ?? (development ? 'http://localhost:4000' : undefined);

export async function getFlats(search: FlatSearch = {}): Promise<Flats> {
  try {
    if (!apiUrl) throw new Error('API_URL is not set');
    const query = new URLSearchParams(
      Object.entries(search).flatMap(([name, value]) => (value ? [[name, String(value)]] : []))
    );
    const response = await fetch(`${apiUrl}/flats?${query}`, {
      next: { revalidate: FRESH_FOR },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`The API answered ${response.status}`);
    return { source: 'live', flats: (await response.json()) as Flat[] };
  } catch (failure) {
    if (development) return { source: 'sample', flats: LISTINGS };
    console.error('Could not load flats:', failure instanceof Error ? failure.message : failure);
    return { source: 'down', flats: [] };
  }
}
