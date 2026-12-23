import { distanceMeters, type Listing, isDirectFromOwner, type Place } from '@/lib/listings';
import { t, taka } from '@/lib/i18n';

/**
 * What a renter is looking for.
 *
 * Asked once during onboarding, then edited from the map. It lives on the
 * device: it is a preference about this search, not a fact about the person.
 */
export type Filters = {
  /** `any` means "do not filter", not "only flats open to both". */
  tenantType: Listing['tenantType'];
  /** Null is no ceiling. */
  maxRent: number | null;
  minBeds: number;
  /** Advance of one month or less — the legal cap, and rare enough to filter for. */
  lowAdvance: boolean;
  ownerOnly: boolean;
  /** Kilometres from the place they travel to. Means nothing until one is set. */
  withinKm: number | null;
};

export const NO_FILTERS: Filters = {
  tenantType: 'any',
  maxRent: null,
  minBeds: 0,
  lowAdvance: false,
  ownerOnly: false,
  withinKm: null,
};

/**
 * Stops on the budget slider. Uneven on purpose: ৳2k matters to someone
 * looking for a mess seat and is noise to someone renting a floor in Gulshan.
 * The final null is "any budget".
 */
export const BUDGET_STOPS: (number | null)[] = [
  5000, 8000, 10000, 12000, 15000, 18000, 20000, 25000, 30000, 40000, 50000, 70000, 100000, null,
];

export function matchesFilters(
  listing: Listing,
  filters: Filters,
  anchor: Place | null = null
): boolean {
  // A flat open to either suits both a family and a bachelor.
  if (
    filters.tenantType !== 'any' &&
    listing.tenantType !== 'any' &&
    listing.tenantType !== filters.tenantType
  ) {
    return false;
  }
  if (filters.maxRent !== null && listing.rent > filters.maxRent) return false;
  if (listing.beds < filters.minBeds) return false;
  // An unknown advance is not a low one.
  if (filters.lowAdvance && (listing.advanceMonths ?? Infinity) > 1) return false;
  if (filters.ownerOnly && !isDirectFromOwner(listing)) return false;
  if (
    anchor &&
    filters.withinKm !== null &&
    distanceMeters(anchor.lat, anchor.lng, listing.lat, listing.lng) > filters.withinKm * 1000
  ) {
    return false;
  }

  return true;
}

export function countActiveFilters(filters: Filters): number {
  return [
    filters.tenantType !== 'any',
    filters.maxRent !== null,
    filters.minBeds > 0,
    filters.lowAdvance,
    filters.ownerOnly,
    filters.withinKm !== null,
  ].filter(Boolean).length;
}

/** Index of the slider stop for a budget, snapping up to the nearest one. */
export function budgetStopIndex(maxRent: number | null): number {
  if (maxRent === null) return BUDGET_STOPS.length - 1;
  const index = BUDGET_STOPS.findIndex((stop) => stop !== null && stop >= maxRent);
  return index === -1 ? BUDGET_STOPS.length - 1 : index;
}

export function formatBudget(maxRent: number | null): string {
  return maxRent === null ? t('Any budget') : taka(maxRent);
}
