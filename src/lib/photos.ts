import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { supabase } from '@/lib/supabase';
import { t } from '@/lib/i18n';

/**
 * Picking, resizing and uploading a flat photo.
 *
 * Two objects go up for every photo: one sized for the detail screen and a
 * thumbnail for lists. R2 has no image transformation of its own, so a list
 * that pulled the full-size file would cost a renter several megabytes to
 * scroll past flats they will never call — on a Dhaka mobile connection that
 * is the difference between usable and not.
 *
 * The resizing happens here rather than server-side because the phone already
 * holds the pixels, and uploading 6 MB to shrink it to 200 KB wastes the
 * expensive half of the trip.
 */

/** Wide enough for a full-bleed hero on any phone, small enough to send. */
const DISPLAY_WIDTH = 1600;
const THUMB_WIDTH = 480;
const DISPLAY_QUALITY = 0.8;
const THUMB_QUALITY = 0.7;

export type UploadResult = { ok: boolean; error?: string };

async function resize(uri: string, width: number, compress: number): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  context.resize({ width });

  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress });

  return saved.uri;
}

/** Streams a local file to a presigned URL without loading it into JS memory twice. */
async function put(uploadUrl: string, uri: string): Promise<void> {
  const body = await fetch(uri).then((response) => response.blob());

  const response = await fetch(uploadUrl, {
    method: 'PUT',
    body,
    headers: { 'Content-Type': 'image/jpeg' },
  });

  if (!response.ok) {
    throw new Error(`Upload failed (${response.status}).`);
  }
}

/**
 * Picks one photo from the library and attaches it to a listing.
 *
 * Returns rather than throws: a failed photo upload must never look like a
 * failed listing, because the listing is the thing that matters and it is
 * already published by the time this runs.
 */
export async function addPhotoToListing(listingId: string): Promise<UploadResult> {
  try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      return { ok: false, error: t('Photo access is off. Turn it on in Settings to add pictures.') };
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 1,
      allowsEditing: true,
      aspect: [4, 3],
    });

    if (picked.canceled || !picked.assets?.length) return { ok: true };

    const original = picked.assets[0];
    const [displayUri, thumbUri] = await Promise.all([
      resize(original.uri, DISPLAY_WIDTH, DISPLAY_QUALITY),
      resize(original.uri, THUMB_WIDTH, THUMB_QUALITY),
    ]);

    // The app never holds R2 credentials; this asks the Edge Function for a
    // pair of URLs scoped to one object key each.
    const { data, error } = await supabase.functions.invoke('sign-upload', {
      body: { listingId, contentType: 'image/jpeg' },
    });

    if (error) return { ok: false, error: error.message };

    const { objectKey, thumbKey, uploadUrl, thumbUploadUrl } = data as {
      objectKey: string;
      thumbKey: string;
      uploadUrl: string;
      thumbUploadUrl: string;
    };

    await Promise.all([put(uploadUrl, displayUri), put(thumbUploadUrl, thumbUri)]);

    // Only now is the row written: a photo row pointing at an object that
    // failed to upload would render as a permanently broken image.
    const { error: insertFailure } = await supabase.from('listing_photos').insert({
      listing_id: listingId,
      object_key: objectKey,
      thumb_key: thumbKey,
      width: DISPLAY_WIDTH,
    });

    if (insertFailure) return { ok: false, error: insertFailure.message };

    return { ok: true };
  } catch (failure) {
    return {
      ok: false,
      error: failure instanceof Error ? failure.message : t('Could not upload the photo.'),
    };
  }
}
