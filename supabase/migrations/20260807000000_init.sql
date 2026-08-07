-- WalkToLet backend: text data in Postgres, photos in Cloudflare R2.
--
-- Only object *keys* live here. Bytes live in R2 and are written through a
-- presigned URL, because R2 credentials are account-wide — an app bundle that
-- carried them would let any user with apktool overwrite every photo in the
-- bucket. See supabase/README.md for the upload path.

-- PostGIS goes in `extensions`, per Supabase convention, and the search path
-- is widened for the rest of this migration. Generated columns resolve their
-- functions at CREATE TABLE time, so st_makepoint has to be reachable here or
-- the table definitions fail outright.
create extension if not exists postgis with schema extensions;
set search_path = public, extensions;

create type tenant_type as enum ('family', 'bachelor', 'any');
create type listing_status as enum ('available', 'rented');


-- ---------------------------------------------------------------------------
-- Identity
-- ---------------------------------------------------------------------------

-- Mirrors auth.users so listings can carry a display name without exposing the
-- auth schema. Phone stays nullable: Google sign-in gives us an email but no
-- number, and the owner adds one only when they first publish.
create table profiles (
  id          uuid primary key references auth.users on delete cascade,
  name        text not null default '',
  phone       text unique,
  email       text,
  picture_url text,
  created_at  timestamptz not null default now()
);

create function handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name, email, phone, picture_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    new.email,
    new.phone,
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();


-- ---------------------------------------------------------------------------
-- Buildings and listings
-- ---------------------------------------------------------------------------

-- A Dhaka landlord owns a building and lets several flats in it, so the pin
-- belongs to the building and the flats hang off it. This is also why the app
-- offers "add another flat" after publishing — same gate, different unit.
create table buildings (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references profiles (id) on delete cascade,
  area       text not null,
  label      text,
  lat        double precision not null check (lat between -90 and 90),
  lng        double precision not null check (lng between -180 and 180),
  -- Derived rather than passed in, so a client can never write a pin whose
  -- geometry disagrees with its own latitude and longitude.
  geom       geography (point, 4326) generated always as
               (st_setsrid(st_makepoint(lng, lat), 4326)::geography) stored,
  created_at timestamptz not null default now()
);

create index buildings_geom_idx on buildings using gist (geom);
create index buildings_owner_idx on buildings (owner_id);

-- The bounds mirror src/lib/validate-listing.ts on purpose. Client validation
-- is a courtesy to the person typing; these are the actual guarantee. The
-- build that shipped a flat at 27 taka a month passed a client check that read
-- `if (!rent)`, and nothing behind it disagreed.
create table listings (
  id             uuid primary key default gen_random_uuid(),
  building_id    uuid not null references buildings (id) on delete cascade,
  owner_id       uuid not null references profiles (id) on delete cascade,
  title          text not null check (char_length(trim(title)) >= 4),
  rent           integer not null check (rent between 1000 and 1000000),
  beds           smallint not null check (beds between 1 and 20),
  baths          smallint not null check (baths between 1 and 20),
  size_sqft      integer check (size_sqft between 50 and 20000),
  tenant_type    tenant_type not null default 'any',
  advance_months smallint not null default 0 check (advance_months between 0 and 12),
  service_charge integer not null default 0 check (service_charge >= 0),
  floor          text,
  contact        text not null check (contact ~ '^[0-9]{11}$'),
  available_from date,
  status         listing_status not null default 'available',
  -- Last time the owner said it was still free. A stale pin is worse than no
  -- pin, so the app fades listings past three weeks rather than deleting them.
  confirmed_at   timestamptz not null default now(),
  created_at     timestamptz not null default now()
);

create index listings_building_idx on listings (building_id);
create index listings_owner_idx on listings (owner_id);
create index listings_open_idx on listings (status, confirmed_at desc)
  where status = 'available';

-- What the map reads. Flattening the join here keeps viewport queries to one
-- round trip and lets the client keep treating a listing as a self-contained
-- record with its own coordinates.
create view listings_public with (security_invoker = on) as
  select l.id, l.title, l.rent, l.beds, l.baths, l.size_sqft, l.tenant_type,
         l.advance_months, l.service_charge, l.floor, l.contact,
         l.available_from, l.status, l.confirmed_at, l.created_at,
         l.owner_id, l.building_id,
         b.area, b.lat, b.lng, b.geom
    from listings l
    join buildings b on b.id = l.building_id;


-- ---------------------------------------------------------------------------
-- Photos
-- ---------------------------------------------------------------------------

-- Keys, not bytes. `thumb_key` is a second, smaller object written at upload
-- time: R2 has no image resizing of its own, so a list that pulled full-size
-- photos would cost every renter a few megabytes per scroll.
create table listing_photos (
  id         uuid primary key default gen_random_uuid(),
  listing_id uuid not null references listings (id) on delete cascade,
  object_key text not null unique,
  thumb_key  text,
  width      integer,
  height     integer,
  sort       smallint not null default 0,
  created_at timestamptz not null default now()
);

create index listing_photos_listing_idx on listing_photos (listing_id, sort);


-- ---------------------------------------------------------------------------
-- Saved flats
-- ---------------------------------------------------------------------------

-- Flats a renter starred. Nobody takes the first flat they walk past, and
-- without a shortlist the only way to hold a candidate is a phone call — the
-- expensive move for both sides.
create table saved_listings (
  user_id    uuid not null references auth.users (id) on delete cascade,
  listing_id uuid not null references listings (id) on delete cascade,
  saved_at   timestamptz not null default now(),
  primary key (user_id, listing_id)
);

create index saved_listings_user_idx on saved_listings (user_id, saved_at desc);


-- ---------------------------------------------------------------------------
-- Standing searches
-- ---------------------------------------------------------------------------

-- An alert is a promise to come back to someone days or weeks later, so it
-- belongs to an account rather than to a handset: tied to the device it dies
-- with a reinstall, and it could never become a push notification.
create table alerts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  label       text not null,
  lat         double precision not null check (lat between -90 and 90),
  lng         double precision not null check (lng between -180 and 180),
  geom        geography (point, 4326) generated always as
                (st_setsrid(st_makepoint(lng, lat), 4326)::geography) stored,
  radius_m    integer not null check (radius_m between 100 and 20000),
  max_rent    integer check (max_rent > 0),
  min_beds    smallint check (min_beds between 1 and 20),
  tenant_type tenant_type,
  push_token  text,
  created_at  timestamptz not null default now()
);

create index alerts_geom_idx on alerts using gist (geom);
create index alerts_user_idx on alerts (user_id);

-- Replaces the notifiedIds array the device kept: one flat must never alert
-- the same watcher twice, and the primary key is what enforces it.
create table alert_notifications (
  alert_id   uuid not null references alerts (id) on delete cascade,
  listing_id uuid not null references listings (id) on delete cascade,
  sent_at    timestamptz not null default now(),
  primary key (alert_id, listing_id)
);

-- Server-side twin of matchesAlert() in src/lib/alerts.ts. Both must agree,
-- including the rule that a family watcher still hears about flats open to
-- either type — that one has a test on the client and is easy to get wrong.
create function alerts_matching_listing(p_listing_id uuid)
returns setof alerts
language sql stable security definer
-- Not `search_path = ''`: st_dwithin lives in extensions, not pg_catalog, so
-- an empty path fails to resolve it at call time. Both schemas named here are
-- owned by postgres and not writable by users, so nothing can be shadowed.
set search_path = public, extensions as $$
  select a.*
    from public.alerts a
    join public.listings_public l on l.id = p_listing_id
   where l.status = 'available'
     and st_dwithin(a.geom, l.geom, a.radius_m)
     and (a.max_rent is null or l.rent <= a.max_rent)
     and (a.min_beds is null or l.beds >= a.min_beds)
     and (
       a.tenant_type is null
       or a.tenant_type = 'any'
       or l.tenant_type = 'any'
       or l.tenant_type = a.tenant_type
     )
     and not exists (
       select 1 from public.alert_notifications n
        where n.alert_id = a.id and n.listing_id = l.id
     );
$$;

-- Postgres grants EXECUTE on new functions to PUBLIC by default. Left alone,
-- this one is a privacy hole with a REST endpoint in front of it: it is
-- security definer, so it bypasses RLS, and any signed-in user could call it
-- with a listing id and read back every watcher's home coordinates. Only the
-- server-side matcher needs it.
revoke all on function alerts_matching_listing(uuid) from public, anon, authenticated;
grant execute on function alerts_matching_listing(uuid) to service_role;


-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table profiles enable row level security;
alter table buildings enable row level security;
alter table listings enable row level security;
alter table listing_photos enable row level security;
alter table saved_listings enable row level security;
alter table alerts enable row level security;
alter table alert_notifications enable row level security;

-- Contact details are the payload of the whole app, but they belong to open
-- listings, not to a browsable directory of people. Profiles stay private and
-- a listing carries its own contact number.
create policy "profiles are self-service"
  on profiles for select using (auth.uid() = id);
create policy "own profile is editable"
  on profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- Pins are public: a renter walking down a road is not signed in as anyone.
create policy "buildings are public"
  on buildings for select using (true);
create policy "owners write their buildings"
  on buildings for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

create policy "open listings are public"
  on listings for select using (status = 'available' or auth.uid() = owner_id);
create policy "owners write their listings"
  on listings for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

create policy "photos follow their listing"
  on listing_photos for select using (
    exists (
      select 1 from listings l
       where l.id = listing_id and (l.status = 'available' or auth.uid() = l.owner_id)
    )
  );
create policy "owners write their photos"
  on listing_photos for all using (
    exists (select 1 from listings l where l.id = listing_id and l.owner_id = auth.uid())
  ) with check (
    exists (select 1 from listings l where l.id = listing_id and l.owner_id = auth.uid())
  );

-- A shortlist is nobody else's business, least of all the landlord's — an
-- owner who could see who starred a flat has an obvious reason to raise it.
create policy "saved flats are private"
  on saved_listings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- An alert reveals where someone is looking to live. Nobody else reads these.
create policy "alerts are private"
  on alerts for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "alert history is private"
  on alert_notifications for select using (
    exists (select 1 from alerts a where a.id = alert_id and a.user_id = auth.uid())
  );
