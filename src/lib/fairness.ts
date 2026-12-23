import type { Listing } from '@/lib/listings';
import { neighbourhoodOf, type RentRange, rentRange } from '@/lib/rents';

export type Fairness = {
  verdict: 'below' | 'usual' | 'above';
  /** How far from the typical rent, in taka. Never negative. */
  gap: number;
  /** The flats it was held against, without this one. */
  range: RentRange;
  /** Null when there were too few nearby and all of Dhaka had to do. */
  area: string | null;
};

/** Fewer than this and one odd rent decides the answer. */
const ENOUGH = 3;
/** Within a tenth of typical is haggling room, not a difference. */
const USUAL = 0.1;

/**
 * Is this rent fair? Compared with flats of the same bedrooms in the same
 * neighbourhood, and only when there are enough of them to mean something.
 */
export function fairness(listing: Listing, listings: Listing[]): Fairness | null {
  const alike = listings.filter(
    (other) => other.id !== listing.id && other.beds === listing.beds && other.rent > 0
  );
  const area = neighbourhoodOf({ label: listing.area, lat: listing.lat, lng: listing.lng }).label;
  const near = alike.filter(
    (other) => neighbourhoodOf({ label: other.area, lat: other.lat, lng: other.lng }).label === area
  );

  const local = near.length >= ENOUGH;
  const range = rentRange(local ? near : alike);
  if (!range || range.count < ENOUGH) return null;

  const gap = listing.rent - range.typical;
  return {
    verdict: Math.abs(gap) <= range.typical * USUAL ? 'usual' : gap < 0 ? 'below' : 'above',
    gap: Math.abs(gap),
    range,
    area: local ? area : null,
  };
}
