import { alreadyOnMap, latinDigits, mobileNumber, readSign, numberInPhoto, type Sign, signMatches } from '@/lib/signs';
import { NO_FILTERS } from '@/lib/filters';

describe('mobileNumber', () => {
  it.each([
    ['01711000001', '01711000001'],
    ['+880 1711-000001', '01711000001'],
    ['০১৭১১০০০০০১', '01711000001'],
  ])('reads %s', (written, number) => expect(mobileNumber(written)).toBe(number));

  it.each(['0171100000', '01211000001', '98765432101', ''])('refuses %s', (written) =>
    expect(mobileNumber(written)).toBeNull()
  );
});

describe('readSign', () => {
  it('reads an ordinary painted board', () => {
    expect(readSign(['TO-LET', '3 Bed Flat, 2nd Floor', 'Family only', 'Rent: Tk 25,000', 'Call 01711-000 001'])).toEqual({
      contact: '01711000001',
      rent: 25000,
      beds: 3,
      tenantType: 'family',
    });
  });

  it('repairs letters mistaken for digits in a phone number', () => {
    expect(readSign(['O17I1OOOOO1']).contact).toBe('01711000001');
  });

  it('reads Bangla', () => {
    expect(readSign(['বাসা ভাড়া', '২ রুম', 'ব্যাচেলর', 'ভাড়া ১২,০০০ টাকা', '০১৭১১০০০০০১'])).toEqual({
      contact: '01711000001',
      rent: 12000,
      beds: 2,
      tenantType: 'bachelor',
    });
  });

  it('does not take a house number, year or phone number for the rent', () => {
    const sign = readSign(['House 3200, Road 11', 'Est. 2019', 'Rent call 01711000001']);
    expect(sign.rent).toBeUndefined();
  });

  it('understands 25k, 18000/- and a rent on the line below', () => {
    expect(readSign(['rent 25k']).rent).toBe(25000);
    expect(readSign(['18000/-']).rent).toBe(18000);
    expect(readSign(['RENT', '15,500']).rent).toBe(15500);
  });

  it('leaves the tenant open when the board names both', () => {
    expect(readSign(['Family / Bachelor']).tenantType).toBeUndefined();
  });

  it('finds nothing in nothing', () => expect(readSign([])).toEqual({}));
});

it('turns only Bangla digits into Latin ones', () => {
  expect(latinDigits('রোড ১১, House 5')).toBe('রোড 11, House 5');
});

describe('alreadyOnMap', () => {
  const board = { lat: 23.8069, lng: 90.3687, contact: '+8801711000001' };
  it('knows the same board seen from across the road', () => {
    expect(alreadyOnMap({ lat: 23.8072, lng: 90.3687, contact: '01711000001' }, [board])).toBe(board);
  });
  it('lets one owner have boards on two streets', () => {
    expect(alreadyOnMap({ lat: 23.81, lng: 90.3687, contact: '01711000001' }, [board])).toBeNull();
  });
  it('lets two owners share a gate', () => {
    expect(alreadyOnMap({ ...board, contact: '01811000001' }, [board])).toBeNull();
  });
});

describe('signMatches', () => {
  const sign: Sign = {
    id: 's', photo: 's.jpg', lat: 23.808, lng: 90.37, area: 'Mirpur', contact: '01712345678',
    tenantType: 'any', spottedAt: '2026-12-23',
  };

  it('keeps a board that does not say, and drops one that says otherwise', () => {
    expect(signMatches(sign, { ...NO_FILTERS, maxRent: 10000, minBeds: 3, tenantType: 'family' })).toBe(true);
    expect(signMatches({ ...sign, rent: 18000 }, { ...NO_FILTERS, maxRent: 10000 })).toBe(false);
    expect(signMatches({ ...sign, tenantType: 'bachelor' }, { ...NO_FILTERS, tenantType: 'family' })).toBe(false);
  });

  it('measures from the place someone travels to', () => {
    const buet = { label: 'BUET', lat: 23.7266, lng: 90.3927 };
    expect(signMatches(sign, { ...NO_FILTERS, withinKm: 5 }, buet)).toBe(false);
    expect(signMatches(sign, { ...NO_FILTERS, withinKm: 10 }, buet)).toBe(true);
  });
});

describe('numberInPhoto', () => {
  it('finds the number through spacing, and notices when it is not there', () => {
    expect(numberInPhoto('01712345678', ['TO-LET', '01712-345678'])).toBe(true);
    expect(numberInPhoto('01712345679', ['TO-LET', '01712-345678'])).toBe(false);
  });
});
