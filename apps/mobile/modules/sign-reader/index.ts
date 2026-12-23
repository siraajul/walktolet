import { requireOptionalNativeModule } from 'expo';

type SignReader = { readLines(uri: string): Promise<string[]> };

const native = requireOptionalNativeModule<SignReader>('SignReader');

/**
 * The lines of text in a photo, read on the phone.
 *
 * Empty when nothing was legible, and also in a build made before this module
 * existed: the renter types the number instead, which is always possible.
 */
export async function readLines(uri: string): Promise<string[]> {
  try {
    return (await native?.readLines(uri)) ?? [];
  } catch {
    return [];
  }
}
