import { AwsClient } from 'npm:aws4fetch@1.0.20';
import { createClient } from 'npm:@supabase/supabase-js@2';

/**
 * Hands back a short-lived presigned PUT so the app can upload a flat photo
 * straight to Cloudflare R2.
 *
 * The app never holds R2 credentials. R2 access keys are account-wide — there
 * is no per-user R2 credential the way Supabase Storage has per-user policies
 * — so a key shipped in the bundle could be pulled out of the APK and used to
 * overwrite every photo in the bucket. This function is the only thing that
 * holds them, and it signs a URL scoped to one object key for a few minutes.
 *
 * Ownership is checked with the *caller's* token rather than the service role,
 * so the listings RLS policy is what decides, not a condition rewritten here
 * that could drift away from it.
 */

const ALLOWED: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** Long enough for a slow upload on Dhaka mobile data, short enough to be dull if leaked. */
const EXPIRY_SECONDS = 600;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);

  const authorization = request.headers.get('Authorization');
  if (!authorization) return json({ error: 'Sign in first.' }, 401);

  const accountId = Deno.env.get('R2_ACCOUNT_ID');
  const bucket = Deno.env.get('R2_BUCKET');
  const accessKeyId = Deno.env.get('R2_ACCESS_KEY_ID');
  const secretAccessKey = Deno.env.get('R2_SECRET_ACCESS_KEY');

  if (!accountId || !bucket || !accessKeyId || !secretAccessKey) {
    // Loud and specific: the alternative is a signed URL that 403s on upload
    // and sends whoever debugs it looking at the app instead of the config.
    return json({ error: 'R2 is not configured on this function.' }, 500);
  }

  let body: { listingId?: string; contentType?: string };
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Expected a JSON body.' }, 400);
  }

  const { listingId, contentType } = body;
  if (!listingId) return json({ error: 'listingId is required.' }, 400);

  const extension = ALLOWED[contentType ?? ''];
  if (!extension) return json({ error: 'Photos must be JPEG, PNG or WebP.' }, 400);

  // The caller's own token: RLS decides whether they can see this listing, and
  // owner_id decides whether they may add to it.
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authorization } } }
  );

  const { data: user } = await supabase.auth.getUser();
  if (!user?.user) return json({ error: 'Sign in first.' }, 401);

  const { data: listing, error } = await supabase
    .from('listings')
    .select('id, owner_id')
    .eq('id', listingId)
    .maybeSingle();

  if (error) return json({ error: error.message }, 400);
  if (!listing || listing.owner_id !== user.user.id) {
    // Same answer for "no such listing" and "not yours", so this cannot be
    // used to find out which listing ids exist.
    return json({ error: 'That listing is not yours.' }, 403);
  }

  const id = crypto.randomUUID();
  const objectKey = `listings/${listingId}/${id}.${extension}`;
  const thumbKey = `listings/${listingId}/${id}_thumb.${extension}`;

  const r2 = new AwsClient({ accessKeyId, secretAccessKey, service: 's3', region: 'auto' });

  const presign = async (key: string) => {
    const url = new URL(`https://${accountId}.r2.cloudflarestorage.com/${bucket}/${key}`);
    url.searchParams.set('X-Amz-Expires', String(EXPIRY_SECONDS));
    const signed = await r2.sign(url, { method: 'PUT', aws: { signQuery: true } });
    return signed.url;
  };

  return json({
    objectKey,
    thumbKey,
    uploadUrl: await presign(objectKey),
    thumbUploadUrl: await presign(thumbKey),
    expiresIn: EXPIRY_SECONDS,
  });
});
