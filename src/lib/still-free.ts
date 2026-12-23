import type { Listing } from '@/lib/listings';

/** Asked weekly: three weeks is when a listing starts to look abandoned. */
export const ASK_AFTER_DAYS = 7;
const DAY = 86_400_000;

const lastConfirmed = (listing: Listing) =>
  new Date(listing.confirmedAt ?? listing.createdAt ?? 0).getTime();

/** Whether it is time to ask the owner again. */
export function dueForCheck(listing: Listing, now = Date.now()): boolean {
  return listing.status !== 'rented' && now - lastConfirmed(listing) >= ASK_AFTER_DAYS * DAY;
}

/**
 * When to ask about each flat: a week after it was last confirmed, at ten in
 * the morning. One that is already overdue is asked about tomorrow, not at
 * whatever hour the app happened to open.
 */
export function stillFreePlan(listings: Listing[], now = new Date()): { listing: Listing; at: Date }[] {
  return listings
    .filter((listing) => listing.status !== 'rented')
    .map((listing) => {
      const at = new Date(Math.max(lastConfirmed(listing) + ASK_AFTER_DAYS * DAY, now.getTime()));
      at.setHours(10, 0, 0, 0);
      if (at <= now) at.setDate(at.getDate() + 1);
      return { listing, at };
    });
}

/** A "called, it's gone" report stands until the owner confirms the flat again. */
export function reportedGone(listing: Listing, gone: Record<string, string>): boolean {
  const at = gone[listing.id];
  return Boolean(at) && !(listing.confirmedAt && new Date(listing.confirmedAt) > new Date(at));
}
