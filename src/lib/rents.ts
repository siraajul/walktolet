import { AREAS } from '@/lib/areas';
import { type Filters, matchesFilters } from '@/lib/filters';
import { distanceMeters, type Listing, type Place } from '@/lib/listings';

/** What a group of flats is asking for. Asking rents, not what was agreed. */
export type RentRange = {
  count: number;
  low: Listing;
  high: Listing;
  /** The middle rent. One flat at ৳95k drags an average; it cannot drag this. */
  typical: number;
};

export type RentGroup<Key> = { key: Key; range: RentRange };

/** Below this, a "typical" rent is just somebody's flat. */
export const ENOUGH_FOR_TYPICAL = 3;

/** How far a flat can be from a neighbourhood's centre and still be in it. */
const NEIGHBOURHOOD_M = 2000;

/**
 * Which neighbourhood a spot belongs to.
 *
 * The owner's own words win: the centres of Gulshan and Banani are 400 m
 * apart, so distance alone files "Banani 11" under Gulshan. Somewhere we have
 * no centre for keeps its own name rather than being forced into a neighbour.
 */
export function neighbourhoodOf({ label, lat, lng }: Place): Place {
  const name = label.trim().toLowerCase();
  const named = AREAS.find(
    (area) => name.includes(area.name.toLowerCase()) || name.includes(area.bangla)
  );
  const nearest = AREAS.map((area) => ({
    area,
    meters: distanceMeters(lat, lng, area.lat, area.lng),
  }))
    .filter(({ meters }) => meters <= NEIGHBOURHOOD_M)
    .sort((a, b) => a.meters - b.meters)[0]?.area;

  const area = named ?? nearest;
  return area ? { label: area.name, lat: area.lat, lng: area.lng } : { label: label.trim(), lat, lng };
}

const homeOf = (listing: Listing) =>
  neighbourhoodOf({ label: listing.area, lat: listing.lat, lng: listing.lng });

/**
 * The flats worth comparing: everything the renter could take, at any budget.
 * Keeping the budget would make the highest rent whatever they typed in.
 */
export function comparableFlats(
  listings: Listing[],
  filters: Filters,
  anchor: Place | null = null
): Listing[] {
  return listings.filter(
    (listing) => listing.rent > 0 && matchesFilters(listing, { ...filters, maxRent: null }, anchor)
  );
}

/** Null means the whole city. */
export function flatsIn(listings: Listing[], place: Place | null): Listing[] {
  if (!place) return listings;
  const { label } = neighbourhoodOf(place);
  return listings.filter((listing) => homeOf(listing).label === label);
}

export function rentRange(listings: Listing[]): RentRange | null {
  if (!listings.length) return null;
  const sorted = [...listings].sort((a, b) => a.rent - b.rent);
  const middle = (sorted.length - 1) / 2;
  return {
    count: sorted.length,
    low: sorted[0],
    high: sorted[sorted.length - 1],
    typical: Math.round((sorted[Math.floor(middle)].rent + sorted[Math.ceil(middle)].rent) / 2),
  };
}

/** Rent by bedrooms, smallest first: a mess seat and a full floor share an area. */
export function rentsBySize(listings: Listing[]): RentGroup<number>[] {
  return [...new Set(listings.map((listing) => listing.beds))]
    .sort((a, b) => a - b)
    .map((beds) => ({
      key: beds,
      range: rentRange(listings.filter((listing) => listing.beds === beds))!,
    }));
}

/** Every neighbourhood with a flat in it, cheapest first. */
export function rentsByNeighbourhood(listings: Listing[]): RentGroup<Place>[] {
  const groups = new Map<string, { place: Place; flats: Listing[] }>();
  for (const listing of listings) {
    const place = homeOf(listing);
    const group = groups.get(place.label);
    if (group) group.flats.push(listing);
    else groups.set(place.label, { place, flats: [listing] });
  }
  return [...groups.values()]
    .map(({ place, flats }) => ({ key: place, range: rentRange(flats)! }))
    .sort((a, b) => a.range.typical - b.range.typical);
}
