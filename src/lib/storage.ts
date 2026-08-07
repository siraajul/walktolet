import { Directory, File, Paths } from 'expo-file-system';

/**
 * Tiny JSON store on the app's document directory.
 *
 * expo-file-system is already linked into the dev builds, so this adds
 * persistence without another native rebuild. It is deliberately a thin
 * read/write pair — when the Supabase backend lands, only this file and the
 * store's action bodies change, not the screens.
 */
const DIR = new Directory(Paths.document, 'walktolet');

function fileFor(key: string): File {
  return new File(DIR, `${key}.json`);
}

export function readJson<T>(key: string, fallback: T): T {
  try {
    const file = fileFor(key);
    if (!file.exists) return fallback;

    return JSON.parse(file.textSync()) as T;
  } catch {
    // A corrupt file should reset to defaults, never crash the app on launch.
    return fallback;
  }
}

/**
 * Raw string access, for callers that own their own encoding.
 *
 * Supabase's auth client persists a session as an opaque string and expects to
 * get back exactly what it wrote. Routing that through readJson would re-encode
 * it on every save.
 */
export function readText(key: string): string | null {
  try {
    const file = fileFor(key);
    return file.exists ? file.textSync() : null;
  } catch {
    return null;
  }
}

export function writeText(key: string, value: string): void {
  try {
    if (!DIR.exists) DIR.create({ intermediates: true });

    const file = fileFor(key);
    if (!file.exists) file.create();

    file.write(value);
  } catch (error) {
    console.warn(`[storage] failed to persist "${key}"`, error);
  }
}

export function removeKey(key: string): void {
  try {
    const file = fileFor(key);
    if (file.exists) file.delete();
  } catch (error) {
    console.warn(`[storage] failed to delete "${key}"`, error);
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    if (!DIR.exists) DIR.create({ intermediates: true });

    const file = fileFor(key);
    if (!file.exists) file.create();

    file.write(JSON.stringify(value));
  } catch (error) {
    console.warn(`[storage] failed to persist "${key}"`, error);
  }
}
