import {
  BUDGET_STOPS,
  budgetStopIndex,
  countActiveFilters,
  matchesFilters,
  NO_FILTERS,
} from '@/lib/filters';
import { type Listing, LISTINGS } from '@/lib/listings';

const flat = (patch: Partial<Listing>): Listing => ({ ...LISTINGS[0], ...patch });

describe('matchesFilters', () => {
  it('lets everything through when nothing is set', () => {
    expect(LISTINGS.every((listing) => matchesFilters(listing, NO_FILTERS))).toBe(true);
  });

  it('shows a family the flats open to either, but not bachelor-only ones', () => {
    const family = { ...NO_FILTERS, tenantType: 'family' as const };
    expect(matchesFilters(flat({ tenantType: 'any' }), family)).toBe(true);
    expect(matchesFilters(flat({ tenantType: 'bachelor' }), family)).toBe(false);
  });

  it('includes a flat priced exactly at the ceiling', () => {
    const filters = { ...NO_FILTERS, maxRent: 20000 };
    expect(matchesFilters(flat({ rent: 20000 }), filters)).toBe(true);
    expect(matchesFilters(flat({ rent: 20001 }), filters)).toBe(false);
  });

  it('does not treat an unknown advance as a low one', () => {
    const filters = { ...NO_FILTERS, lowAdvance: true };
    expect(matchesFilters(flat({ advanceMonths: undefined }), filters)).toBe(false);
    expect(matchesFilters(flat({ advanceMonths: 0 }), filters)).toBe(true);
    expect(matchesFilters(flat({ advanceMonths: 2 }), filters)).toBe(false);
  });

  it('treats a listing with no owner account as not direct', () => {
    const filters = { ...NO_FILTERS, ownerOnly: true };
    expect(matchesFilters(flat({ ownerId: undefined }), filters)).toBe(false);
    expect(matchesFilters(flat({ ownerId: 'u1' }), filters)).toBe(true);
  });
});

describe('countActiveFilters', () => {
  it('counts each filter once', () => {
    expect(countActiveFilters(NO_FILTERS)).toBe(0);
    expect(countActiveFilters({ ...NO_FILTERS, maxRent: 20000, minBeds: 2 })).toBe(2);
  });
});

describe('budgetStopIndex', () => {
  it('round-trips every stop', () => {
    BUDGET_STOPS.forEach((stop, index) => expect(budgetStopIndex(stop)).toBe(index));
  });

  it('snaps an in-between budget up, and an enormous one to "any"', () => {
    expect(BUDGET_STOPS[budgetStopIndex(21000)]).toBe(25000);
    expect(BUDGET_STOPS[budgetStopIndex(900000)]).toBeNull();
  });
});
