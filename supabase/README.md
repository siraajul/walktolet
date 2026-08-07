# Backend

Text data in Supabase Postgres. Photos in Cloudflare R2.

## Why the split

Supabase gives us Postgres with PostGIS, which is what the map actually needs —
"every open listing inside this viewport" and "everything within 2 km of this
alert" are one indexed query each, not a full scan filtered on the phone.
Auth and row-level security come from the same place, so a listing's visibility
rule lives next to the listing.

R2 takes the photos because egress is free. Flat photos are the only heavy
thing this app serves, every renter scrolls past dozens without contacting
anyone, and on S3 or Supabase Storage that browsing traffic is billed by the
gigabyte.

## Uploading a photo

R2 access keys are **account-wide** — there is no per-user R2 credential. Anything
shipped in the app bundle can be pulled back out of the APK, so the app never
holds them. Instead:

1. App asks a Supabase Edge Function for an upload URL, sending its Supabase JWT.
2. The function verifies the JWT, confirms the caller owns the listing, and
   returns a presigned `PUT` valid for a few minutes, scoped to one object key.
3. App uploads the bytes straight to R2 — they never pass through Supabase.
4. App inserts the key into `listing_photos`. RLS checks ownership again.

Reads need no signing: the bucket is served read-only over its public domain.
That is currently the managed `r2.dev` subdomain, which Cloudflare rate-limits
and does not intend for production traffic — a custom domain on a zone you own
is the swap to make before launch, and it changes only `r2PublicUrl`.

R2 has no image transformation, so the app resizes before uploading and writes
two objects — a display-size image and a thumbnail (`object_key` and
`thumb_key`). Otherwise a scroll through the list pulls full-resolution
photographs over a Dhaka mobile connection.

## What exists

| | |
| --- | --- |
| Supabase project | `vbcgryhlcmxcmxpbtyfp` — Postgres 17, `ap-northeast-1` |
| R2 bucket | `walktolet-photos` — APAC, public reads on `pub-9bfc…r2.dev` |
| Edge Function | `sign-upload` — presigns one PUT per photo |

## Configuration

Client (`app.json` → `extra`, safe to ship):

| | |
| --- | --- |
| `supabaseUrl` | Project URL |
| `supabaseKey` | Publishable key — public by design; RLS is the actual guard |
| `r2PublicUrl` | Public read domain for the bucket |

Edge Function secrets — **never in the repo or the app bundle**. Set once with
`npx supabase secrets set`, or from the dashboard under Edge Functions →
Secrets:

| | |
| --- | --- |
| `R2_ACCOUNT_ID` | Cloudflare account id |
| `R2_BUCKET` | `walktolet-photos` |
| `R2_ACCESS_KEY_ID` | R2 S3 access key id |
| `R2_SECRET_ACCESS_KEY` | R2 S3 secret |

`sign-upload` returns **500 "R2 is not configured on this function"** until all
four are present.

## Applying the schema

```bash
npx supabase link --project-ref vbcgryhlcmxcmxpbtyfp
npx supabase db push
```

## Auth configuration

Email confirmation is **off** (`mailer_autoconfirm = true`). Sign-up returns a
session immediately and sends no email.

That is a deliberate testing setting, not a default worth keeping. Supabase's
built-in sender is capped at **two emails an hour for the whole project** and
the cap cannot be raised — the Management API refuses it outright:

> Custom SMTP required to configure RATE_LIMIT_EMAIL_SENT.

So with confirmation on, the third tester to sign up in an hour gets nothing
and no way to tell that from a bug. Turning it off removes the email from the
path entirely.

**Before real users:** add SMTP (Resend, SendGrid, Postmark) with a sending
domain, then set `mailer_autoconfirm` back to false. Until then anyone can
register any address, including one that is not theirs.

Redirects already point at the app, so confirmation links work the moment it
goes back on:

| | |
| --- | --- |
| `site_url` | `walktolet://auth-callback` |
| `uri_allow_list` | `walktolet://auth-callback,walktolet://*` |

## Known gaps

- **Deleting a listing does not delete its photos from R2.** The database
  cascade drops the rows; the objects stay and keep costing storage. Needs a
  cleanup worker reading a deletion queue, or an R2 lifecycle rule over
  orphaned prefixes.
- **Alerts fire nothing yet.** `alerts_matching_listing()` finds who should be
  told; something still has to call it on insert and send a push.
- **No seed data.** The twelve sample listings live in `src/lib/listings.ts`
  and have no owner, so they cannot be inserted as-is.
