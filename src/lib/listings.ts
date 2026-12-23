import type { FeatureCollection, Point } from 'geojson';

import type { Database } from '@/lib/database.types';
import { getLanguage, t, taka } from '@/lib/i18n';

/** A named spot on the map. */
export type Place = { label: string; lat: number; lng: number };

/**
 * A to-let listing pinned to a building by its owner.
 *
 * Coordinates come from the owner dropping a pin while standing at the
 * building — geocoding a Dhaka address ("House 32, Road 11, Block C") only
 * resolves to road level, which is not precise enough to tell a walking user
 * which gate to knock on.
 */
export type Listing = {
  id: string;
  title: string;
  area: string;
  /** Monthly rent in BDT. */
  rent: number;
  beds: number;
  baths: number;
  sizeSqft: number;
  /** Dhaka landlords advertise for one or the other, rarely both. */
  tenantType: 'family' | 'bachelor' | 'any';
  availableFrom: string;
  contact: string;
  lat: number;
  lng: number;
  /**
   * Months of rent demanded as advance. Section 10 of the Premises Rent
   * Control Act caps this at one month, but three to six is routinely asked
   * for and it is the number that decides whether a tenant can afford to move
   * at all — so it is a first-class field, not a detail buried in a phone call.
   */
  advanceMonths?: number;
  /** Monthly service charge, quoted separately from rent almost everywhere. */
  serviceCharge?: number;
  /**
   * Last time the owner confirmed the flat is still free. Tenants' single
   * biggest complaint is crossing the city for a flat that went days ago, so
   * listings go stale rather than lingering forever.
   */
  confirmedAt?: string;
  /**
   * Which floor the unit is on. Dhaka landlords typically own the whole
   * building and let several flats in it, so one pin carries many units and
   * "3rd floor" is how a caller identifies which one they mean.
   */
  floor?: string;
  /** Owner account that posted this, if any. Seed listings have none. */
  ownerId?: string;
  /**
   * A To-Let sign comes down when the flat is taken. A stale pin is worse than
   * no pin, so listings carry explicit status rather than being deleted.
   */
  status?: 'available' | 'rented';
  createdAt?: string;
};

/**
 * A row of `listings_public`, the view that flattens a listing onto its
 * building's pin. Every column is nullable in the generated type because
 * Postgres cannot promise a view's columns are not null, so the mapper below
 * is where those become the guarantees the screens rely on.
 */
type ListingRow = Database['public']['Views']['listings_public']['Row'];

export function listingFromRow(row: ListingRow): Listing {
  return {
    id: row.id ?? '',
    title: row.title ?? '',
    area: row.area ?? '',
    rent: row.rent ?? 0,
    beds: row.beds ?? 0,
    baths: row.baths ?? 0,
    sizeSqft: row.size_sqft ?? 0,
    tenantType: row.tenant_type ?? 'any',
    availableFrom: row.available_from ?? '',
    contact: row.contact ?? '',
    lat: row.lat ?? 0,
    lng: row.lng ?? 0,
    advanceMonths: row.advance_months ?? 0,
    serviceCharge: row.service_charge ?? 0,
    confirmedAt: row.confirmed_at ?? undefined,
    floor: row.floor ?? undefined,
    ownerId: row.owner_id ?? undefined,
    status: row.status ?? 'available',
    createdAt: row.created_at ?? undefined,
  };
}

/**
 * The sample inventory, kept only as a fixture.
 *
 * These twelve flats now live in the database — see the seed migration. The
 * array stays so tests have realistic Dhaka coordinates to work with without
 * reaching the network.
 */
export const LISTINGS: Listing[] = [
  {
    id: 'l1',
    title: '3 bed flat, lift + generator',
    area: 'Dhanmondi 27',
    rent: 42000,
    beds: 3,
    baths: 3,
    sizeSqft: 1450,
    tenantType: 'family',
    availableFrom: '2026-09-01',
    contact: '+8801711000001',
    advanceMonths: 2,
    serviceCharge: 2500,
    lat: 23.7461,
    lng: 90.3742,
  },
  {
    id: 'l2',
    title: 'Sublet room for bachelors',
    area: 'Dhanmondi 15',
    rent: 9000,
    beds: 1,
    baths: 1,
    sizeSqft: 220,
    tenantType: 'bachelor',
    availableFrom: '2026-08-15',
    contact: '+8801711000002',
    advanceMonths: 1,
    serviceCharge: 800,
    lat: 23.7489,
    lng: 90.3771,
  },
  {
    id: 'l3',
    title: 'Semi-furnished 2 bed',
    area: 'Banani 11',
    rent: 55000,
    beds: 2,
    baths: 2,
    sizeSqft: 1200,
    tenantType: 'any',
    availableFrom: '2026-08-20',
    contact: '+8801711000003',
    advanceMonths: 3,
    serviceCharge: 4000,
    lat: 23.7937,
    lng: 90.4066,
  },
  {
    id: 'l4',
    title: 'Full floor, 4 bed, parking',
    area: 'Gulshan 2',
    rent: 95000,
    beds: 4,
    baths: 4,
    sizeSqft: 2400,
    tenantType: 'family',
    availableFrom: '2026-10-01',
    contact: '+8801711000004',
    advanceMonths: 3,
    serviceCharge: 6000,
    lat: 23.7925,
    lng: 90.4078,
  },
  {
    id: 'l5',
    title: '2 bed near Gulshan 1 circle',
    area: 'Gulshan 1',
    rent: 48000,
    beds: 2,
    baths: 2,
    sizeSqft: 1100,
    tenantType: 'any',
    availableFrom: '2026-09-10',
    contact: '+8801711000005',
    advanceMonths: 2,
    serviceCharge: 3500,
    lat: 23.7806,
    lng: 90.4142,
  },
  {
    id: 'l6',
    title: 'Budget 2 bed, 6th floor',
    area: 'Mirpur 10',
    rent: 18000,
    beds: 2,
    baths: 1,
    sizeSqft: 750,
    tenantType: 'family',
    availableFrom: '2026-08-10',
    contact: '+8801711000006',
    advanceMonths: 1,
    serviceCharge: 1200,
    lat: 23.8069,
    lng: 90.3687,
  },
  {
    id: 'l7',
    title: 'Bachelor mess seat',
    area: 'Mirpur 12',
    rent: 5500,
    beds: 1,
    baths: 1,
    sizeSqft: 180,
    tenantType: 'bachelor',
    availableFrom: '2026-08-09',
    contact: '+8801711000007',
    advanceMonths: 1,
    serviceCharge: 500,
    lat: 23.8223,
    lng: 90.3654,
  },
  {
    id: 'l8',
    title: '3 bed with balcony',
    area: 'Uttara Sector 7',
    rent: 32000,
    beds: 3,
    baths: 2,
    sizeSqft: 1300,
    tenantType: 'family',
    availableFrom: '2026-09-01',
    contact: '+8801711000008',
    advanceMonths: 2,
    serviceCharge: 2000,
    lat: 23.8759,
    lng: 90.3795,
  },
  {
    id: 'l9',
    title: 'Newly built 2 bed',
    area: 'Mohammadpur',
    rent: 21000,
    beds: 2,
    baths: 2,
    sizeSqft: 900,
    tenantType: 'any',
    availableFrom: '2026-08-25',
    contact: '+8801711000009',
    advanceMonths: 1,
    serviceCharge: 1500,
    lat: 23.757,
    lng: 90.3585,
  },
  {
    id: 'l10',
    title: 'Studio near BRAC University',
    area: 'Bashundhara R/A',
    rent: 15000,
    beds: 1,
    baths: 1,
    sizeSqft: 450,
    tenantType: 'bachelor',
    availableFrom: '2026-08-12',
    contact: '+8801711000010',
    advanceMonths: 1,
    serviceCharge: 1000,
    lat: 23.8203,
    lng: 90.4257,
  },
  {
    id: 'l11',
    title: 'Old building, 3 bed, cheap',
    area: 'Lalbagh',
    rent: 12000,
    beds: 3,
    baths: 1,
    sizeSqft: 850,
    tenantType: 'family',
    availableFrom: '2026-08-18',
    contact: '+8801711000011',
    advanceMonths: 1,
    serviceCharge: 800,
    lat: 23.719,
    lng: 90.388,
  },
  {
    id: 'l12',
    title: 'Office-cum-residence',
    area: 'Motijheel',
    rent: 38000,
    beds: 2,
    baths: 2,
    sizeSqft: 1150,
    tenantType: 'any',
    availableFrom: '2026-09-05',
    contact: '+8801711000012',
    advanceMonths: 2,
    serviceCharge: 3000,
    lat: 23.733,
    lng: 90.4172,
  },
];

/** A listing unconfirmed for this long is treated as probably gone. */
export const STALE_AFTER_DAYS = 21;

export function daysSinceConfirmed(listing: Listing): number | null {
  const stamp = listing.confirmedAt ?? listing.createdAt;
  if (!stamp) return null;

  return Math.floor((Date.now() - new Date(stamp).getTime()) / 86_400_000);
}

export function isStale(listing: Listing): boolean {
  const days = daysSinceConfirmed(listing);
  return days !== null && days > STALE_AFTER_DAYS;
}

export function freshnessLabel(listing: Listing): string {
  const days = daysSinceConfirmed(listing);
  if (days === null) return t('Availability not confirmed');
  if (days <= 0) return t('Confirmed available today');
  if (days === 1) return t('Confirmed available yesterday');
  if (days <= STALE_AFTER_DAYS) return t('Confirmed available {n} days ago', { n: days });

  return t('Not confirmed for {n} days, may be gone', { n: days });
}

/**
 * What a tenant actually has to hand over on move-in day: the advance deposit,
 * the first month, and the first service charge. Quoting only the rent is why
 * so many viewings end in a wasted trip.
 */
export function moveInCost(listing: Listing): number {
  const advance = (listing.advanceMonths ?? 0) * listing.rent;
  return advance + listing.rent + (listing.serviceCharge ?? 0);
}

/** Listings posted through an owner account carry no broker commission. */
export function isDirectFromOwner(listing: Listing): boolean {
  return Boolean(listing.ownerId);
}

/** Groups flats that share one building pin, for multi-storey owners. */
export function buildingKey(listing: Listing): string {
  return `${listing.lat.toFixed(5)},${listing.lng.toFixed(5)}`;
}

/** For labels the map engine draws itself. Its font has no Bangla. */
const pinLabel = (rent: number) => (rent >= 1000 ? `৳${Math.round(rent / 1000)}k` : `৳${rent}`);

/** `42000` -> `৳42k`, kept short enough to sit inside a map pin. */
export function formatRentShort(rent: number): string {
  if (getLanguage() === 'en') return pinLabel(rent);
  return rent >= 1000 ? t('{n}k', { n: Math.round(rent / 1000) }) : taka(rent);
}

/** `42000` -> `৳42,000/mo` for detail views. */
export function formatRentFull(rent: number): string {
  return t('{rent}/mo', { rent: taka(rent) });
}

export function getListing(id: string): Listing | undefined {
  return LISTINGS.find((listing) => listing.id === id);
}

/**
 * MapLibre clusters and styles GeoJSON natively, so listings cross into the
 * map as a FeatureCollection rather than as individual marker components.
 */
export function toFeatureCollection(
  listings: Listing[]
): FeatureCollection<Point, { id: string; label: string; rent: number }> {
  return {
    type: 'FeatureCollection',
    features: listings.map((listing) => ({
      type: 'Feature',
      id: listing.id,
      geometry: { type: 'Point', coordinates: [listing.lng, listing.lat] },
      properties: {
        id: listing.id,
        label: pinLabel(listing.rent),
        rent: listing.rent,
      },
    })),
  };
}

/** Metres between two coordinates, for the walking "near me" list. */
export function distanceMeters(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(toLat - fromLat);
  const dLng = toRad(toLng - fromLng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(fromLat)) * Math.cos(toRad(toLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function formatDistance(meters: number): string {
  return meters < 1000
    ? t('{n} m', { n: Math.round(meters) })
    : t('{n} km', { n: Number((meters / 1000).toFixed(1)) });
}
