-- The twelve sample flats that used to live in src/lib/listings.ts.
--
-- They move here because the map is now server-backed: a fresh install with an
-- empty database shows a blank map over Dhaka, which reads as the app being
-- broken rather than the city having no flats.
--
-- They need an owner, since listings.owner_id is not null, so this creates one
-- demo account. It is a real auth user with a password nobody holds — inserted
-- here rather than through signup because signup sends email and is rate
-- limited. Delete this migration's data before real users arrive.

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change,
  email_change_token_new, email_change_token_current,
  phone_change, phone_change_token, reauthentication_token
) values (
  '00000000-0000-0000-0000-000000000000',
  '00000000-0000-4000-8000-000000000001',
  'authenticated', 'authenticated',
  'demo@walktolet.app',
  extensions.crypt(extensions.gen_random_uuid()::text, extensions.gen_salt('bf')),
  now(), now(), now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"name":"WalkToLet Demo"}'::jsonb,
  '', '', '', '', '', '', '', ''
) on conflict (id) do nothing;

create temporary table seed_flats (
  n int, area text, title text, rent int, beds int, baths int, sqft int,
  tenant text, avail date, contact text, adv int, svc int, lat float8, lng float8
);

insert into seed_flats values
  (1,  'Dhanmondi 27',    '3 bed flat, lift + generator', 42000, 3, 3, 1450, 'family',   '2026-09-01', '01711000001', 2, 2500, 23.7461, 90.3742),
  (2,  'Dhanmondi 15',    'Sublet room for bachelors',     9000, 1, 1,  220, 'bachelor', '2026-08-15', '01711000002', 1,  800, 23.7489, 90.3771),
  (3,  'Banani 11',       'Semi-furnished 2 bed',         55000, 2, 2, 1200, 'any',      '2026-08-20', '01711000003', 3, 4000, 23.7937, 90.4066),
  (4,  'Gulshan 2',       'Full floor, 4 bed, parking',   95000, 4, 4, 2400, 'family',   '2026-10-01', '01711000004', 3, 6000, 23.7925, 90.4078),
  (5,  'Gulshan 1',       '2 bed near Gulshan 1 circle',  48000, 2, 2, 1100, 'any',      '2026-09-10', '01711000005', 2, 3500, 23.7806, 90.4142),
  (6,  'Mirpur 10',       'Budget 2 bed, 6th floor',      18000, 2, 1,  750, 'family',   '2026-08-10', '01711000006', 1, 1200, 23.8069, 90.3687),
  (7,  'Mirpur 12',       'Bachelor mess seat',            5500, 1, 1,  180, 'bachelor', '2026-08-09', '01711000007', 1,  500, 23.8223, 90.3654),
  (8,  'Uttara Sector 7', '3 bed with balcony',           32000, 3, 2, 1300, 'family',   '2026-09-01', '01711000008', 2, 2000, 23.8759, 90.3795),
  (9,  'Mohammadpur',     'Newly built 2 bed',            21000, 2, 2,  900, 'any',      '2026-08-25', '01711000009', 1, 1500, 23.7570, 90.3585),
  (10, 'Bashundhara R/A', 'Studio near BRAC University',  15000, 1, 1,  450, 'bachelor', '2026-08-12', '01711000010', 1, 1000, 23.8203, 90.4257),
  (11, 'Lalbagh',         'Old building, 3 bed, cheap',   12000, 3, 1,  850, 'family',   '2026-08-18', '01711000011', 1,  800, 23.7190, 90.3880),
  (12, 'Motijheel',       'Office-cum-residence',         38000, 2, 2, 1150, 'any',      '2026-09-05', '01711000012', 2, 3000, 23.7330, 90.4172);

-- Ids are derived from the row number so re-running this changes nothing.
insert into public.buildings (id, owner_id, area, lat, lng)
select ('00000000-0000-4000-9000-' || lpad(n::text, 12, '0'))::uuid,
       '00000000-0000-4000-8000-000000000001',
       area, lat, lng
  from seed_flats
on conflict (id) do nothing;

insert into public.listings (
  id, building_id, owner_id, title, rent, beds, baths, size_sqft,
  tenant_type, advance_months, service_charge, contact, available_from
)
select ('00000000-0000-4000-a000-' || lpad(n::text, 12, '0'))::uuid,
       ('00000000-0000-4000-9000-' || lpad(n::text, 12, '0'))::uuid,
       '00000000-0000-4000-8000-000000000001',
       title, rent, beds, baths, sqft,
       tenant::tenant_type, adv, svc, contact, avail
  from seed_flats
on conflict (id) do nothing;

drop table seed_flats;
