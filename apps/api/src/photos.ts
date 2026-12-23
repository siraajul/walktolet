import { randomUUID } from 'node:crypto';

import type { PhotoUpload } from '@walktolet/core/api';
import { AwsClient } from 'aws4fetch';

import { config } from './config';
import { sql } from './db';
import { Problem } from './problem';

/** Long enough for a slow upload on mobile data, short enough to be dull if leaked. */
const EXPIRY_SECONDS = 600;

const MOST_PHOTOS = 12;

const client =
  config.r2 &&
  new AwsClient({
    accessKeyId: config.r2.accessKeyId,
    secretAccessKey: config.r2.secretAccessKey,
    service: 's3',
    region: 'auto',
  });

async function mustOwn(listingId: string, accountId: string) {
  const [mine] = await sql`select 1 from listings where id = ${listingId} and owner_id = ${accountId}`;
  if (!mine) throw new Problem(404, 'That flat is no longer here.');
}

/**
 * Lets a phone send one photo straight to the bucket. The app never holds the
 * bucket's keys: they could be pulled out of it and used on every photo.
 */
export async function signUpload(listingId: string, accountId: string): Promise<PhotoUpload> {
  await mustOwn(listingId, accountId);
  if (!config.r2 || !client) throw new Problem(503, 'Photos are not set up on the server yet.');

  const { bucketUrl } = config.r2;
  const base = `listings/${listingId}/${randomUUID()}`;
  const [objectKey, thumbKey] = [`${base}.jpg`, `${base}_thumb.jpg`];
  const presign = async (key: string) => {
    const url = new URL(`${bucketUrl}/${key}`);
    url.searchParams.set('X-Amz-Expires', String(EXPIRY_SECONDS));
    return (await client.sign(url, { method: 'PUT', aws: { signQuery: true } })).url;
  };
  return { objectKey, thumbKey, uploadUrl: await presign(objectKey), thumbUploadUrl: await presign(thumbKey) };
}

/** Records a photo once it is up: a row for a missing file shows as broken. */
export async function addPhoto(listingId: string, accountId: string, objectKey: string, thumbKey: string) {
  await mustOwn(listingId, accountId);
  const base = `listings/${listingId}/`;
  if (!objectKey.startsWith(base) || !thumbKey.startsWith(base)) {
    throw new Problem(400, 'Could not upload the photo.');
  }
  const [{ count }] = await sql<{ count: number }[]>`
    select count(*)::int as count from listing_photos where listing_id = ${listingId}`;
  if (count >= MOST_PHOTOS) throw new Problem(400, 'That flat has enough photos.');
  await sql`
    insert into listing_photos (listing_id, object_key, thumb_key)
    values (${listingId}, ${objectKey}, ${thumbKey}) on conflict (object_key) do nothing`;
}

/** The flat is already gone, so a photo left behind is untidy and no more. */
export async function deletePhotos(keys: string[]) {
  if (!config.r2 || !client) return;
  const { bucketUrl } = config.r2;
  const results = await Promise.allSettled(keys.map((key) => client.fetch(`${bucketUrl}/${key}`, { method: 'DELETE' })));
  const left = results.filter((result) => result.status === 'rejected' || !result.value.ok).length;
  if (left) console.warn(`${left} of ${keys.length} photo files were not deleted`);
}
