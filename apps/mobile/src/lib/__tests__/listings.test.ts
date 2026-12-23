import {
  STALE_AFTER_DAYS,
  buildingKey,
  daysSinceConfirmed,
  distanceMeters,
  formatDistance,
  formatRentFull,
  formatRentShort,
  isDirectFromOwner,
  isStale,
  moveInCost,
  toFeatureCollection,
  type Listing,
} from '@/lib/listings';

function listing(overrides: Partial<Listing> = {}): Listing {
  return {
    id: 'l1',
    title: '2 bed near Mohakhali DOHS',
    area: 'Mohakhali',
    rent: 27000,
    beds: 2,
    baths: 1,
    sizeSqft: 1050,
    tenantType: 'family',
    availableFrom: '2026-09-01',
    contact: '01711223344',
    lat: 23.7806,
    lng: 90.4074,
    ...overrides,
  };
}

describe('distanceMeters', () => {
  it('is zero for the same point', () => {
    expect(distanceMeters(23.78, 90.4, 23.78, 90.4)).toBe(0);
  });

  it('matches a known Dhaka distance', () => {
    // Mohakhali -> Gulshan 2 is roughly 2.4 km on the ground.
    const metres = distanceMeters(23.7806, 90.4074, 23.7925, 90.4078);
    expect(metres).toBeGreaterThan(1_200);
    expect(metres).toBeLessThan(1_400);
  });

  it('is symmetric', () => {
    const there = distanceMeters(23.74, 90.37, 23.87, 90.38);
    const back = distanceMeters(23.87, 90.38, 23.74, 90.37);
    expect(there).toBeCloseTo(back, 6);
  });
});

describe('formatting', () => {
  it('abbreviates rent for map pins', () => {
    expect(formatRentShort(42000)).toBe('৳42k');
    expect(formatRentShort(5500)).toBe('৳6k');
    expect(formatRentShort(900)).toBe('৳900');
  });

  it('writes rent in full for detail views', () => {
    expect(formatRentFull(42000)).toBe('৳42,000/mo');
  });

  it('switches distance units at a kilometre', () => {
    expect(formatDistance(450)).toBe('450 m');
    expect(formatDistance(1500)).toBe('1.5 km');
  });
});

describe('moveInCost', () => {
  it('sums advance, first month and service charge', () => {
    expect(moveInCost(listing({ rent: 27000, advanceMonths: 2, serviceCharge: 2000 }))).toBe(
      27000 * 2 + 27000 + 2000
    );
  });

  it('treats missing advance and service charge as zero', () => {
    expect(moveInCost(listing({ rent: 27000 }))).toBe(27000);
  });
});

describe('freshness', () => {
  const NOW = new Date('2026-08-07T12:00:00.000Z');

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(NOW);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('counts days from the last confirmation', () => {
    expect(daysSinceConfirmed(listing({ confirmedAt: '2026-08-05T12:00:00.000Z' }))).toBe(2);
  });

  it('prefers confirmedAt over createdAt', () => {
    const subject = listing({
      createdAt: '2026-01-01T00:00:00.000Z',
      confirmedAt: '2026-08-06T12:00:00.000Z',
    });
    expect(daysSinceConfirmed(subject)).toBe(1);
    expect(isStale(subject)).toBe(false);
  });

  it('goes stale only after the threshold', () => {
    const onThreshold = new Date(NOW.getTime() - STALE_AFTER_DAYS * 86_400_000).toISOString();
    const pastThreshold = new Date(NOW.getTime() - (STALE_AFTER_DAYS + 1) * 86_400_000).toISOString();

    expect(isStale(listing({ confirmedAt: onThreshold }))).toBe(false);
    expect(isStale(listing({ confirmedAt: pastThreshold }))).toBe(true);
  });

  it('is not stale when never stamped', () => {
    expect(daysSinceConfirmed(listing())).toBeNull();
    expect(isStale(listing())).toBe(false);
  });
});

describe('ownership', () => {
  it('treats owner-posted listings as broker-free', () => {
    expect(isDirectFromOwner(listing({ ownerId: 'o_1' }))).toBe(true);
    expect(isDirectFromOwner(listing())).toBe(false);
  });
});

describe('buildingKey', () => {
  it('groups flats that share a pin', () => {
    const ground = listing({ id: 'a', floor: '1st' });
    const upstairs = listing({ id: 'b', floor: '3rd' });
    expect(buildingKey(ground)).toBe(buildingKey(upstairs));
  });

  it('separates different buildings', () => {
    expect(buildingKey(listing())).not.toBe(buildingKey(listing({ lat: 23.9 })));
  });
});

describe('toFeatureCollection', () => {
  it('emits GeoJSON in lng,lat order', () => {
    const collection = toFeatureCollection([listing()]);
    expect(collection.type).toBe('FeatureCollection');
    expect(collection.features).toHaveLength(1);
    // GeoJSON is lng-first; swapping these silently puts Dhaka in the ocean.
    expect(collection.features[0].geometry.coordinates).toEqual([90.4074, 23.7806]);
  });

  it('carries the label the map pin renders', () => {
    expect(toFeatureCollection([listing()]).features[0].properties.label).toBe('৳27k');
  });
});
