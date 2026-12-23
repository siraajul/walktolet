import { placeName } from '@/lib/places';
import { type Listing, distanceMeters, formatDistance, formatRentFull } from '@/lib/listings';
import { plural, t } from '@/lib/i18n';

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
  /**
   * Listing ids already notified about, so one flat never alerts twice.
   *
   * Kept on the device rather than in the row: matching runs client-side for
   * now, so the record of what this handset has already shown belongs with the
   * handset. Server-side matching writes `alert_notifications` instead.
   */
  notifiedIds?: string[];
};

export const ALERT_RADIUS_OPTIONS = [500, 1000, 2000, 5000] as const;

/** Stable key for "this alert has already told someone about this flat". */
export function notificationKey(alertId: string, listingId: string): string {
  return `${alertId}:${listingId}`;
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
  const parts = [t('within {distance}', { distance: formatDistance(alert.radiusM) })];

  if (alert.maxRent !== undefined) parts.push(t('under {rent}', { rent: formatRentFull(alert.maxRent) }));
  if (alert.minBeds !== undefined) parts.push(t('{n}+ beds', { n: alert.minBeds }));
  if (alert.tenantType && alert.tenantType !== 'any') parts.push(alert.tenantType === 'family' ? t('family only') : t('bachelor only'));

  return parts.join(' · ');
}

export function alertNotificationBody(alert: Alert, listing: Listing): string {
  const distance = distanceMeters(alert.lat, alert.lng, listing.lat, listing.lng);

  return t('{rent} · {beds} in {area}, {distance} from your {alert} alert.', {
    rent: formatRentFull(listing.rent),
    beds: plural(listing.beds, '{n} bed', '{n} beds'),
    area: placeName(listing.area),
    distance: formatDistance(distance),
    alert: placeName(alert.label),
  });
}

/** The watched area as a map shape. A flat-earth circle is exact enough at 5 km. */
export function alertArea(lat: number, lng: number, radiusM: number): GeoJSON.Feature<GeoJSON.Polygon> {
  const latDegrees = radiusM / 111_320;
  const lngDegrees = latDegrees / Math.cos((lat * Math.PI) / 180);
  const ring = Array.from({ length: 65 }, (_, index) => {
    const angle = ((index % 64) / 64) * 2 * Math.PI;
    return [lng + lngDegrees * Math.cos(angle), lat + latDegrees * Math.sin(angle)];
  });
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } };
}
