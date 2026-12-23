import { NO_FILTERS } from '@/lib/filters';
import { type Listing, LISTINGS } from '@/lib/listings';
import {
  comparableFlats,
  flatsIn,
  neighbourhoodOf,
  rentRange,
  rentsByNeighbourhood,
  rentsBySize,
} from '@/lib/rents';

const flat = (patch: Partial<Listing>): Listing => ({ ...LISTINGS[0], ...patch });
const rents = (...values: number[]) => values.map((rent, i) => flat({ id: `r${i}`, rent }));

describe('rentRange', () => {
  it('finds the cheapest and dearest flat', () => {
    const range = rentRange(rents(20000, 5500, 95000))!;
    expect([range.low.rent, range.typical, range.high.rent]).toEqual([5500, 20000, 95000]);
  });

  it('takes the midpoint of the middle two when the count is even', () => {
    expect(rentRange(rents(10000, 40000, 20000, 12000))!.typical).toBe(16000);
  });

  it('has nothing to say about no flats', () => {
    expect(rentRange([])).toBeNull();
  });

  it('leaves the list it was given in order', () => {
    const list = rents(3, 1, 2);
    rentRange(list);
    expect(list.map((l) => l.rent)).toEqual([3, 1, 2]);
  });
});

describe('neighbourhoodOf', () => {
  it('trusts the written area over the nearest centre', () => {
    // Closer to Gulshan's centre than to Banani's.
    expect(neighbourhoodOf({ label: 'Banani 11', lat: 23.7937, lng: 90.4066 }).label).toBe('Banani');
  });

  it('reads Bangla names', () => {
    expect(neighbourhoodOf({ label: 'মিরপুর ১০', lat: 0, lng: 0 }).label).toBe('Mirpur');
  });

  it('falls back to the nearest centre for a name it does not know', () => {
    expect(neighbourhoodOf({ label: 'Road 5', lat: 23.747, lng: 90.3765 }).label).toBe('Dhanmondi');
  });

  it('keeps the name of somewhere it has no centre for', () => {
    expect(neighbourhoodOf({ label: 'Savar', lat: 23.8583, lng: 90.2667 }).label).toBe('Savar');
  });
});

describe('area overview', () => {
  it('gathers a neighbourhood from its sub-areas, whichever was searched', () => {
    const ids = (label: string) =>
      flatsIn(LISTINGS, { label, lat: 23.7465, lng: 90.376 }).map((l) => l.id);
    expect(ids('Dhanmondi')).toEqual(['l1', 'l2']);
    expect(ids('Dhanmondi 27')).toEqual(['l1', 'l2']);
  });

  it('covers every flat when no area is chosen', () => {
    expect(flatsIn(LISTINGS, null)).toHaveLength(LISTINGS.length);
  });

  it('ignores the budget but keeps the other filters', () => {
    const flats = comparableFlats(LISTINGS, { ...NO_FILTERS, tenantType: 'family', maxRent: 10000 });
    expect(rentRange(flats)!.high.rent).toBe(95000);
    expect(flats.some((l) => l.tenantType === 'bachelor')).toBe(false);
  });

  it('drops flats with no rent, which would always be the cheapest', () => {
    expect(comparableFlats([flat({ rent: 0 })], NO_FILTERS)).toEqual([]);
  });

  it('groups by bedrooms, smallest first', () => {
    const sizes = rentsBySize(LISTINGS);
    expect(sizes.map((s) => s.key)).toEqual([1, 2, 3, 4]);
    expect(sizes[0].range.low.rent).toBe(5500);
  });

  it('ranks neighbourhoods cheapest first and loses no flat', () => {
    const areas = rentsByNeighbourhood(LISTINGS);
    const typical = areas.map((a) => a.range.typical);
    expect(typical).toEqual([...typical].sort((a, b) => a - b));
    expect(areas.reduce((sum, a) => sum + a.range.count, 0)).toBe(LISTINGS.length);
  });
});
