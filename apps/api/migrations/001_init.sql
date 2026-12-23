-- PostgreSQL holds the truth. Photos are in Cloudflare R2, with only their
-- keys here, and Elasticsearch holds a copy of what is searchable.

create type tenant_type as enum ('family', 'bachelor', 'any');
create type listing_status as enum ('available', 'rented');


-- People -------------------------------------------------------------------

create table accounts (
  id             uuid primary key default gen_random_uuid(),
  email          text not null unique check (email = lower(email)),
  -- True once somebody has proved the address is theirs, which today only
  -- Google does. See signInWithGoogle in src/auth.ts for why it matters.
  email_verified boolean not null default false,
  password_hash  text,
  google_id      text unique,
  name           text not null default '',
  -- Google gives no number, so an owner adds one when they first list a flat.
  phone          text unique,
  picture_url    text,
  -- Set with `npm run make-admin`, never through the API.
  is_admin       boolean not null default false,
  created_at     timestamptz not null default now()
);

-- Only a hash is kept: a leaked copy of this table signs nobody in.
create table sessions (
  token_hash bytea primary key,
  account_id uuid not null references accounts on delete cascade,
  -- Only a sign-in at the dashboard may use the dashboard.
  for_admin  boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index sessions_account_idx on sessions (account_id);


-- Flats --------------------------------------------------------------------

-- A Dhaka landlord owns a building and lets several flats in it, so the pin
-- belongs to the building and the flats hang off it.
create table buildings (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references accounts on delete cascade,
  area       text not null check (char_length(area) between 1 and 80),
  lat        double precision not null check (lat between -90 and 90),
  lng        double precision not null check (lng between -180 and 180),
  created_at timestamptz not null default now()
);

create index buildings_owner_idx on buildings (owner_id);

-- The bounds mirror the app's own checks on purpose. Those are a courtesy to
-- the person typing; these are the guarantee. A build once shipped that let a
-- flat go up at 27 taka a month.
create table listings (
  id             uuid primary key default gen_random_uuid(),
  building_id    uuid not null references buildings on delete cascade,
  owner_id       uuid not null references accounts on delete cascade,
  title          text not null check (char_length(trim(title)) between 4 and 120),
  rent           integer not null check (rent between 1000 and 1000000),
  beds           smallint not null check (beds between 1 and 20),
  baths          smallint not null check (baths between 1 and 20),
  size_sqft      integer check (size_sqft between 50 and 20000),
  tenant_type    tenant_type not null default 'any',
  advance_months smallint not null default 0 check (advance_months between 0 and 12),
  service_charge integer not null default 0 check (service_charge between 0 and 1000000),
  floor          text check (char_length(floor) <= 40),
  contact        text not null check (contact ~ '^[0-9]{11}$'),
  available_from date,
  status         listing_status not null default 'available',
  -- Last time the owner said it was still free. A stale pin is worse than no
  -- pin, so the app fades flats past three weeks.
  confirmed_at   timestamptz not null default now(),
  created_at     timestamptz not null default now()
);

create index listings_building_idx on listings (building_id);
create index listings_owner_idx on listings (owner_id);
create index listings_open_idx on listings (confirmed_at desc) where status = 'available';

-- `thumb_key` is a second, smaller object: R2 cannot resize, and a list of
-- full-size photos would cost a renter megabytes per scroll.
create table listing_photos (
  id         uuid primary key default gen_random_uuid(),
  listing_id uuid not null references listings on delete cascade,
  object_key text not null unique,
  thumb_key  text not null,
  created_at timestamptz not null default now()
);

create index listing_photos_listing_idx on listing_photos (listing_id, created_at);


-- What a renter keeps ------------------------------------------------------

create table saved_listings (
  account_id uuid not null references accounts on delete cascade,
  listing_id uuid not null references listings on delete cascade,
  saved_at   timestamptz not null default now(),
  primary key (account_id, listing_id)
);

create index saved_listings_listing_idx on saved_listings (listing_id);

create table alerts (
  id          uuid primary key default gen_random_uuid(),
  account_id  uuid not null references accounts on delete cascade,
  label       text not null check (char_length(label) between 1 and 120),
  lat         double precision not null check (lat between -90 and 90),
  lng         double precision not null check (lng between -180 and 180),
  radius_m    integer not null check (radius_m between 100 and 20000),
  max_rent    integer check (max_rent > 0),
  min_beds    smallint check (min_beds between 1 and 20),
  tenant_type tenant_type,
  created_at  timestamptz not null default now()
);

create index alerts_account_idx on alerts (account_id);


-- What admins did ----------------------------------------------------------

-- The title is copied because the flat may be gone by the time anyone asks.
create table admin_actions (
  id         bigint generated always as identity primary key,
  admin_id   uuid references accounts on delete set null,
  change     text not null check (change in ('confirmed', 'rented', 'available', 'removed')),
  listing_id uuid not null,
  title      text not null,
  at         timestamptz not null default now()
);

create index admin_actions_at_idx on admin_actions (at desc);
create index admin_actions_admin_idx on admin_actions (admin_id);


-- Keeping search up to date ------------------------------------------------

-- Written in the same transaction as the change itself, so search can fall
-- behind while Elasticsearch is down but can never miss anything.
create table search_queue (
  listing_id uuid primary key,
  queued_at  timestamptz not null default now()
);

create function queue_for_search() returns trigger language plpgsql as $$
begin
  insert into search_queue (listing_id)
  values (case tg_op when 'DELETE' then old.id else new.id end)
  on conflict (listing_id) do update set queued_at = now();
  return null;
end;
$$;

create trigger listings_search
  after insert or update or delete on listings
  for each row execute function queue_for_search();
