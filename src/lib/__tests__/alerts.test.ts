import { claimOrphanAlerts, describeAlert, matchesAlert, type Alert } from '@/lib/alerts';
import type { Listing } from '@/lib/listings';

const MOHAKHALI = { lat: 23.7806, lng: 90.4074 };

function alert(overrides: Partial<Alert> = {}): Alert {
  return {
    id: 'a1',
    label: 'Mohakhali',
    lat: MOHAKHALI.lat,
    lng: MOHAKHALI.lng,
    radiusM: 1000,
    createdAt: '2026-08-01T00:00:00.000Z',
    notifiedIds: [],
    ...overrides,
  };
}

function listing(overrides: Partial<Listing> = {}): Listing {
  return {
    id: 'l1',
    title: '2 bed',
    area: 'Mohakhali',
    rent: 27000,
    beds: 2,
    baths: 1,
    sizeSqft: 1050,
    tenantType: 'family',
    availableFrom: '2026-09-01',
    contact: '01711223344',
    lat: MOHAKHALI.lat,
    lng: MOHAKHALI.lng,
    ...overrides,
  };
}

describe('matchesAlert', () => {
  it('matches a listing at the watched point', () => {
    expect(matchesAlert(alert(), listing())).toBe(true);
  });

  it('excludes listings beyond the radius', () => {
    // Uttara is ~11 km from Mohakhali, far outside a 1 km watch.
    expect(matchesAlert(alert(), listing({ lat: 23.8759, lng: 90.3795 }))).toBe(false);
  });

  it('never matches a rented listing', () => {
    expect(matchesAlert(alert(), listing({ status: 'rented' }))).toBe(false);
  });

  describe('rent ceiling', () => {
    it('excludes listings above it', () => {
      expect(matchesAlert(alert({ maxRent: 20000 }), listing({ rent: 27000 }))).toBe(false);
    });

    it('includes a listing exactly at it', () => {
      expect(matchesAlert(alert({ maxRent: 27000 }), listing({ rent: 27000 }))).toBe(true);
    });
  });

  describe('bedrooms', () => {
    it('excludes listings with too few', () => {
      expect(matchesAlert(alert({ minBeds: 3 }), listing({ beds: 2 }))).toBe(false);
    });

    it('includes listings with more than asked', () => {
      expect(matchesAlert(alert({ minBeds: 2 }), listing({ beds: 4 }))).toBe(true);
    });
  });

  describe('tenant type', () => {
    it('excludes a mismatched type', () => {
      expect(matchesAlert(alert({ tenantType: 'bachelor' }), listing({ tenantType: 'family' }))).toBe(
        false
      );
    });

    // A family watcher should still hear about flats open to either — those are
    // available to them, and excluding them hides real options.
    it('includes listings open to either type', () => {
      expect(matchesAlert(alert({ tenantType: 'family' }), listing({ tenantType: 'any' }))).toBe(
        true
      );
    });

    it('ignores the filter when watching for any', () => {
      expect(
        matchesAlert(alert({ tenantType: 'any' }), listing({ tenantType: 'bachelor' }))
      ).toBe(true);
    });
  });
});

// Alerts became account-scoped after build 2 shipped. Testers are carrying
// alerts saved with no owner at all, and the whole point of an alert is that
// it survives until something matches it.
describe('claimOrphanAlerts', () => {
  it('adopts alerts saved before accounts existed', () => {
    const [claimed] = claimOrphanAlerts([alert()], 'u_1');
    expect(claimed.userId).toBe('u_1');
  });

  it('never reassigns an alert that already has an owner', () => {
    const [untouched] = claimOrphanAlerts([alert({ userId: 'u_1' })], 'u_2');
    expect(untouched.userId).toBe('u_1');
  });

  it('leaves everything else about the alert alone', () => {
    const original = alert({ maxRent: 20000, notifiedIds: ['l1'] });
    const [claimed] = claimOrphanAlerts([original], 'u_1');
    expect(claimed).toEqual({ ...original, userId: 'u_1' });
  });
});

describe('describeAlert', () => {
  it('summarises radius alone when nothing else is set', () => {
    expect(describeAlert(alert())).toBe('within 1.0 km');
  });

  it('lists every active criterion', () => {
    const summary = describeAlert(
      alert({ radiusM: 500, maxRent: 20000, minBeds: 2, tenantType: 'bachelor' })
    );
    expect(summary).toContain('500 m');
    expect(summary).toContain('৳20,000/mo');
    expect(summary).toContain('2+ beds');
    expect(summary).toContain('bachelor only');
  });
});
