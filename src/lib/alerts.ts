import { type Listing, distanceMeters, formatDistance, formatRentFull } from '@/lib/listings';

/**
 * A standing search for a tenant who looked and found nothing.
 *
 * This is the demand side of the flywheel: most people searching for a flat in
 * Dhaka are searching *before* anything is free in their area. Without alerts
 * they check once, see an empty map, and never return — and the owner who
 * posts two weeks later reaches nobody.
 */
export type Alert = {
  id: string;
  /**
   * Account this alert belongs to. An alert is a promise to tell someone
   * later, so it has to belong to a person rather than to a handset — a
   * device-scoped alert dies with a reinstall and can never become a push.
   * Undefined on alerts saved before accounts were required; the next sign-in
   * adopts those rather than stranding them.
   */
  userId?: string;
  /** Human label for the watched area, e.g. "Mohakhali". */
  label: string;
  lat: number;
  lng: number;
  radiusM: number;
  maxRent?: number;
  minBeds?: number;
  tenantType?: Listing['tenantType'];
  createdAt: string;
  /** Listing ids already notified about, so one flat never alerts twice. */
  notifiedIds: string[];
};

export const ALERT_RADIUS_OPTIONS = [500, 1000, 2000, 5000] as const;

/**
 * Hands alerts saved before accounts existed to whoever signs in first.
 *
 * Testers on build 2 created these against no account at all. Scoping alerts
 * to a user without adopting the old ones would leave them stored but
 * invisible — indistinguishable, from the outside, from the app quietly
 * forgetting them. Alerts already owned by someone are never reassigned, so
 * signing in on a shared handset cannot take over another person's watches.
 */
export function claimOrphanAlerts(alerts: Alert[], userId: string): Alert[] {
  return alerts.map((alert) => (alert.userId ? alert : { ...alert, userId }));
}

export function matchesAlert(alert: Alert, listing: Listing): boolean {
  if (listing.status === 'rented') return false;

  const distance = distanceMeters(alert.lat, alert.lng, listing.lat, listing.lng);
  if (distance > alert.radiusM) return false;

  if (alert.maxRent !== undefined && listing.rent > alert.maxRent) return false;
  if (alert.minBeds !== undefined && listing.beds < alert.minBeds) return false;

  // A "family" watcher should still see flats open to either type.
  if (
    alert.tenantType &&
    alert.tenantType !== 'any' &&
    listing.tenantType !== 'any' &&
    listing.tenantType !== alert.tenantType
  ) {
    return false;
  }

  return true;
}

/** One-line summary of what an alert watches, for the alerts list. */
export function describeAlert(alert: Alert): string {
  const parts = [`within ${formatDistance(alert.radiusM)}`];

  if (alert.maxRent !== undefined) parts.push(`under ${formatRentFull(alert.maxRent)}`);
  if (alert.minBeds !== undefined) parts.push(`${alert.minBeds}+ beds`);
  if (alert.tenantType && alert.tenantType !== 'any') parts.push(`${alert.tenantType} only`);

  return parts.join(' · ');
}

export function alertNotificationBody(alert: Alert, listing: Listing): string {
  const distance = distanceMeters(alert.lat, alert.lng, listing.lat, listing.lng);

  return `${formatRentFull(listing.rent)} · ${listing.beds} bed in ${listing.area}, ${formatDistance(
    distance
  )} from your ${alert.label} alert.`;
}
