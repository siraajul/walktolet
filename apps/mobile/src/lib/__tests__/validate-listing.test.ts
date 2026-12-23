import {
  MAX_RENT,
  MIN_RENT,
  digitsOf,
  isValidListing,
  validateListing,
  type ListingDraft,
} from '@/lib/validate-listing';

/** A draft that passes, so each test can vary exactly one field. */
function draft(overrides: Partial<ListingDraft> = {}): ListingDraft {
  return {
    title: '2 bed near Mohakhali DOHS',
    area: 'Mohakhali',
    rent: '27000',
    beds: '2',
    baths: '1',
    size: '1050',
    contact: '01711223344',
    ...overrides,
  };
}

describe('validateListing', () => {
  it('accepts a complete, plausible listing', () => {
    expect(validateListing(draft())).toEqual({});
    expect(isValidListing(draft())).toBe(true);
  });

  describe('rent', () => {
    // Regression: the original check was `if (!rent)`, so any non-zero number
    // passed. A dropped keystroke published a flat at 27 taka a month and the
    // detail screen rendered "needed on move-in day ৳27".
    it('rejects an implausibly low rent', () => {
      const errors = validateListing(draft({ rent: '27' }));
      expect(errors.rent).toMatch(/too low/i);
    });

    it('rejects an implausibly high rent', () => {
      expect(validateListing(draft({ rent: '99000000' })).rent).toMatch(/too high/i);
    });

    it('rejects a missing rent', () => {
      expect(validateListing(draft({ rent: '' })).rent).toMatch(/enter the monthly rent/i);
    });

    it('accepts the exact bounds', () => {
      expect(validateListing(draft({ rent: String(MIN_RENT) })).rent).toBeUndefined();
      expect(validateListing(draft({ rent: String(MAX_RENT) })).rent).toBeUndefined();
    });

    it('ignores separators a person would type', () => {
      expect(validateListing(draft({ rent: '27,000' })).rent).toBeUndefined();
      expect(validateListing(draft({ rent: '৳ 27000' })).rent).toBeUndefined();
    });
  });

  describe('contact', () => {
    // Was `< 11`, so a 15-digit number passed validation.
    it('rejects a number that is too long', () => {
      expect(validateListing(draft({ contact: '017112233440000' })).contact).toBeDefined();
    });

    it('rejects a number that is too short', () => {
      expect(validateListing(draft({ contact: '0171122' })).contact).toBeDefined();
    });

    it('accepts a formatted 11-digit number', () => {
      expect(validateListing(draft({ contact: '+880 1711-223344' })).contact).toBeDefined();
      expect(validateListing(draft({ contact: '017 112 233 44' })).contact).toBeUndefined();
    });
  });

  describe('optional fields', () => {
    it('allows size to be blank', () => {
      expect(validateListing(draft({ size: '' })).size).toBeUndefined();
    });

    it('still bounds size when given', () => {
      expect(validateListing(draft({ size: '4' })).size).toBeDefined();
      expect(validateListing(draft({ size: '90000' })).size).toBeDefined();
    });
  });

  describe('rooms', () => {
    it('rejects zero or absurd counts', () => {
      expect(validateListing(draft({ beds: '0' })).beds).toBeDefined();
      expect(validateListing(draft({ baths: '99' })).baths).toBeDefined();
    });
  });

  it('reports every offending field at once, not just the first', () => {
    const errors = validateListing(draft({ rent: '5', contact: '1', title: 'x' }));
    expect(Object.keys(errors).sort()).toEqual(['contact', 'rent', 'title']);
  });
});

describe('digitsOf', () => {
  it('strips everything that is not a digit', () => {
    expect(digitsOf('৳ 27,000/mo')).toBe('27000');
    expect(digitsOf('+880 1711-223344')).toBe('8801711223344');
    expect(digitsOf('abc')).toBe('');
  });
});
