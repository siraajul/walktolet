import type { Filters } from '@/lib/filters';
import { distanceMeters, type Listing, type Place } from '@/lib/listings';
import { digitsOf, MAX_RENT, MIN_RENT } from '@/lib/validate-listing';

/**
 * A To-Let board someone walked past and photographed.
 *
 * Not a Listing: nobody has promised anything about it. The rent is often
 * missing, the owner has not signed up, and the only certain facts are where
 * it hangs and the number painted on it.
 */
export type Sign = {
  id: string;
  /** File on this phone. */
  photo: string;
  lat: number;
  lng: number;
  area: string;
  contact: string;
  rent?: number;
  beds?: number;
  tenantType: Listing['tenantType'];
  spottedAt: string;
};

/** What could be read off a board. Anything missing is left for the person. */
export type SignText = Partial<Pick<Sign, 'contact' | 'rent' | 'beds' | 'tenantType'>>;

const BANGLA_ZERO = '০'.charCodeAt(0);

/** Painted boards mix ০১৭ and 017; everything after this only knows 0-9. */
export function latinDigits(text: string): string {
  return text.replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - BANGLA_ZERO));
}

/** `+880 1711-000001` -> `01711000001`. Null when it is not a local mobile. */
export function mobileNumber(text: string): string | null {
  const digits = digitsOf(latinDigits(text)).replace(/^(00)?88(?=01)/, '');
  return /^01[3-9]\d{8}$/.test(digits) ? digits : null;
}

/** Letters a reader mistakes for digits, but only inside something numeric. */
const LOOKALIKES: Record<string, string> = { O: '0', o: '0', I: '1', l: '1', '|': '1', S: '5', B: '8' };
const repair = (run: string) => run.replace(/[OoIl|SB]/g, (letter) => LOOKALIKES[letter]);

const PHONE = /(?:\+?88)?[0Oo][1Il|][\dOoIl|SB](?:[\s.-]?[\dOoIl|SB]){8}/g;
const RENT_WORD = /rent|tk|taka|bdt|৳|ভাড়া|ভাড়া|টাকা/i;

export function readSign(lines: string[]): SignText {
  const text = lines.map(latinDigits);
  const found: SignText = {};

  for (const line of text) {
    const contact = (line.match(PHONE) ?? []).map((run) => mobileNumber(repair(run))).find(Boolean);
    if (contact) {
      found.contact = contact;
      break;
    }
  }

  // Without a word beside it, a number is as likely a house number or a year.
  for (const [index, line] of text.entries()) {
    const said = line.replace(PHONE, ' ');
    const near = RENT_WORD.test(said) || /\d\s*\/-/.test(said);
    // Boards often put "RENT" on one line and the amount under it.
    const under = !near && index > 0 && /^\W*(rent|ভাড়া|ভাড়া)\W*$/i.test(text[index - 1]);
    if (!near && !under) continue;

    const rent = (said.match(/\d[\d,]*(?:\.\d+)?\s*k?\b/gi) ?? [])
      .map((part) => Number(part.replace(/[^\d.]/g, '')) * (/k/i.test(part) ? 1000 : 1))
      .find((amount) => amount >= MIN_RENT && amount <= MAX_RENT);
    if (rent) {
      found.rent = rent;
      break;
    }
  }

  const all = text.join(' ');
  const beds = all.match(/(\d)\s*(?:bed|room|bhk|বেড|রুম)/i);
  if (beds && Number(beds[1]) > 0) found.beds = Number(beds[1]);

  const family = /famil|ফ্যামিলি|পরিবার/i.test(all);
  const bachelor = /bachel|mess|ব্যাচেলর|মেস/i.test(all);
  if (family !== bachelor) found.tenantType = family ? 'family' : 'bachelor';

  return found;
}

/** GPS between tall buildings drifts about this far. */
const SAME_GATE_M = 60;

/** The same number at the same gate is the same board, not a second flat. */
export function alreadyOnMap<T extends { lat: number; lng: number; contact: string }>(
  spot: { lat: number; lng: number; contact: string },
  known: T[]
): T | null {
  const number = mobileNumber(spot.contact);
  return (
    known.find(
      (other) =>
        mobileNumber(other.contact) === number &&
        distanceMeters(spot.lat, spot.lng, other.lat, other.lng) <= SAME_GATE_M
    ) ?? null
  );
}

/** A board says little, so only what it does say can rule it out. */
export function signMatches(
  sign: Sign,
  filters: Pick<Filters, 'tenantType' | 'maxRent' | 'minBeds' | 'withinKm'>,
  anchor: Place | null = null
): boolean {
  if (filters.tenantType !== 'any' && sign.tenantType !== 'any' && sign.tenantType !== filters.tenantType) {
    return false;
  }
  if (filters.maxRent !== null && sign.rent && sign.rent > filters.maxRent) return false;
  if (
    anchor &&
    filters.withinKm !== null &&
    distanceMeters(anchor.lat, anchor.lng, sign.lat, sign.lng) > filters.withinKm * 1000
  ) {
    return false;
  }
  return !(sign.beds && sign.beds < filters.minBeds);
}

/** Whether a typed number is one the reader also saw, spaces and slips aside. */
export function numberInPhoto(contact: string, lines: string[]): boolean {
  const number = mobileNumber(contact);
  if (!number) return false;
  return lines.some((line) =>
    (latinDigits(line).match(PHONE) ?? []).some((run) => mobileNumber(repair(run)) === number)
  );
}
