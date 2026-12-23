import type { Listing } from '@/lib/listings';
import { t } from '@/lib/i18n';

/**
 * Validation for the listing form.
 *
 * Extracted from the screen so it can be tested directly — this is the code
 * that let a slipped keystroke publish a flat at ৳27/mo, which the detail
 * screen then rendered as "needed on move-in day ৳27". The original check was
 * `if (!rent)`, which any non-zero number passes.
 */
export type ListingDraft = {
  title: string;
  area: string;
  rent: string;
  beds: string;
  baths: string;
  size: string;
  contact: string;
};

export type ListingErrors = Partial<Record<keyof ListingDraft | 'form', string>>;

/** Dhaka rents span roughly ৳3k for a mess seat to ৳300k for a Gulshan floor. */
export const MIN_RENT = 1_000;
export const MAX_RENT = 1_000_000;
export const MIN_SIZE = 50;
export const MAX_SIZE = 20_000;
/** Bangladesh mobile numbers are 11 digits (01XXXXXXXXX). */
export const PHONE_DIGITS = 11;

export function digitsOf(value: string): string {
  return value.replace(/[^\d]/g, '');
}

export function validateListing(draft: ListingDraft): ListingErrors {
  const errors: ListingErrors = {};

  const rent = Number(digitsOf(draft.rent));
  const size = Number(digitsOf(draft.size));
  const beds = Number(draft.beds);
  const baths = Number(draft.baths);
  const phone = digitsOf(draft.contact);

  if (draft.title.trim().length < 4) errors.title = t('Give the flat a short title.');
  if (draft.area.trim().length < 2) errors.area = t('Which area is it in?');

  if (!rent) errors.rent = t('Enter the monthly rent.');
  else if (rent < MIN_RENT) errors.rent = t('That looks too low — rent is in taka per month.');
  else if (rent > MAX_RENT) errors.rent = t('That looks too high. Check the amount.');

  if (draft.size && (size < MIN_SIZE || size > MAX_SIZE)) errors.size = t('Size looks off.');
  if (!beds || beds < 1 || beds > 20) errors.beds = t('Check');
  if (!baths || baths < 1 || baths > 20) errors.baths = t('Check');

  if (phone.length !== PHONE_DIGITS) errors.contact = t('Enter an 11-digit mobile number.');

  return errors;
}

export function isValidListing(draft: ListingDraft): boolean {
  return Object.keys(validateListing(draft)).length === 0;
}

/** Normalises a validated draft into the shape the store stores. */
export function draftToListing(
  draft: ListingDraft,
  extra: Pick<Listing, 'lat' | 'lng' | 'tenantType' | 'advanceMonths'> &
    Partial<Pick<Listing, 'floor' | 'serviceCharge' | 'availableFrom'>>
): Omit<Listing, 'id' | 'ownerId' | 'status' | 'createdAt'> {
  return {
    title: draft.title.trim(),
    area: draft.area.trim(),
    rent: Number(digitsOf(draft.rent)),
    beds: Number(draft.beds) || 1,
    baths: Number(draft.baths) || 1,
    sizeSqft: Number(digitsOf(draft.size)) || 0,
    contact: digitsOf(draft.contact),
    availableFrom: extra.availableFrom ?? new Date().toISOString().slice(0, 10),
    tenantType: extra.tenantType,
    lat: extra.lat,
    lng: extra.lng,
    floor: extra.floor,
    advanceMonths: extra.advanceMonths,
    serviceCharge: extra.serviceCharge,
  };
}
