import { Problem } from './problem';

const WINDOW_MS = 15 * 60_000;

type Tries = { count: number; until: number };
const tries = new Map<string, Tries>();

/**
 * Stops somebody guessing. Kept in memory, so each server counts for itself;
 * move it to a shared store before running more than one.
 */
export function limit(key: string, most: number): void {
  const now = Date.now();
  if (tries.size > 10_000) for (const [old, { until }] of tries) if (until < now) tries.delete(old);

  const seen = tries.get(key);
  if (!seen || seen.until < now) {
    tries.set(key, { count: 1, until: now + WINDOW_MS });
    return;
  }
  seen.count += 1;
  if (seen.count > most) throw new Problem(429, 'Too many tries. Wait 15 minutes and try again.');
}

export const forgive = (key: string) => void tries.delete(key);
