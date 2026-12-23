import { HUBS } from '@/lib/anchor';
import { AREAS } from '@/lib/areas';
import { digits, getLanguage, t } from '@/lib/i18n';
import { distanceMeters, formatDistance, type Place } from '@/lib/listings';

/**
 * A place name in the reader's language.
 *
 * Owners type areas in English ("Dhanmondi 27"), so only the neighbourhood is
 * translated and whatever follows it is kept. An unknown name stays as typed.
 */
export function placeName(label: string): string {
  if (getLanguage() === 'en') return label;
  const hub = HUBS.find((place) => place.label === label);
  if (hub) return hub.bangla;
  const area = AREAS.find((place) => label.toLowerCase().startsWith(place.name.toLowerCase()));
  if (area) {
    const rest = label.slice(area.name.length).replace(/\bsector\b/i, 'সেক্টর');
    return digits(area.bangla + rest);
  }
  return digits(t(label));
}

/** "3.2 km from BUET". Straight-line: no travel time is known, so none is claimed. */
export function awayFrom(spot: { lat: number; lng: number }, place: Place): string {
  return t('{distance} from {place}', {
    distance: formatDistance(distanceMeters(spot.lat, spot.lng, place.lat, place.lng)),
    place: placeName(place.label),
  });
}
