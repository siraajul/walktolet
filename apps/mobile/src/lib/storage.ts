import { Directory, File, Paths } from 'expo-file-system';

/**
 * Tiny JSON store on the app's document directory.
 *
 * expo-file-system is already linked into the dev builds, so this adds
 * persistence without another native rebuild.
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

/** Raw string access, for a value that is only a word. */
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
