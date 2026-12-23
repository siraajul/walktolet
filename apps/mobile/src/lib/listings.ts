import { daysSinceConfirmed, type Listing, pinLabel, STALE_AFTER_DAYS } from '@walktolet/core/listings';

import { getLanguage, t, taka } from '@/lib/i18n';

// The rules live in the shared package; what is said about them is said here.
export * from '@walktolet/core/listings';

export function freshnessLabel(listing: Listing): string {
  const days = daysSinceConfirmed(listing);
  if (days === null) return t('Availability not confirmed');
  if (days <= 0) return t('Confirmed available today');
  if (days === 1) return t('Confirmed available yesterday');
  if (days <= STALE_AFTER_DAYS) return t('Confirmed available {n} days ago', { n: days });

  return t('Not confirmed for {n} days, may be gone', { n: days });
}

/** `42000` -> `৳42k`, kept short enough to sit inside a map pin. */
export function formatRentShort(rent: number): string {
  if (getLanguage() === 'en') return pinLabel(rent);
  return rent >= 1000 ? t('{n}k', { n: Math.round(rent / 1000) }) : taka(rent);
}

/** `42000` -> `৳42,000/mo` for detail views. */
export function formatRentFull(rent: number): string {
  return t('{rent}/mo', { rent: taka(rent) });
}

export function formatDistance(meters: number): string {
  return meters < 1000
    ? t('{n} m', { n: Math.round(meters) })
    : t('{n} km', { n: Number((meters / 1000).toFixed(1)) });
}
