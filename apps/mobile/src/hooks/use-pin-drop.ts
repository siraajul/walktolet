import { useEffect, useMemo, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import type { Listing } from '@/lib/listings';

/**
 * `raised`: held above the map, unseen. `poised`: the same, with the timing of
 * the fall handed to the map. `falling`: on the way down. `rest`: standing,
 * which is also how a pin that appears by zooming starts.
 */
export type PinPhase = 'raised' | 'poised' | 'falling' | 'rest';

/** Long enough for the map to take in the new flats before they fall. */
const HOLD_MS = 90;
/** Coming back from the filter sheet, it also has to get out of the way. */
const HOLD_AFTER_RETURN_MS = 380;
/** Two frames: enough for the timing to arrive before the fall does. */
const POISE_MS = 32;
/** Covers the last pin's stagger and landing. */
const FALL_MS = 900;

/**
 * Drops the pins when the flats on the map change.
 *
 * Only the set of flats counts. Zooming, reordering by distance and a refresh
 * that brings back the same flats all leave the pins standing, so a drop always
 * means the answer is different. When the change is made in a sheet over the map,
 * the pins lift straight away and fall once the sheet is gone.
 */
export function usePinDrop(listings: Listing[], uncovered: boolean): PinPhase {
  const reduced = useReducedMotion();
  const flats = useMemo(
    () =>
      listings
        .map((listing) => listing.id)
        .sort()
        .join(),
    [listings]
  );
  const [drop, setDrop] = useState({
    flats: '',
    /** The set that last fell. Differs from `flats` while a drop is waiting. */
    landed: '',
    uncovered,
    hold: 0,
    run: 0,
    phase: 'rest' as PinPhase,
  });

  // Adjusted during render rather than in an effect, so new pins are never
  // painted standing for a frame before they are lifted.
  if (flats !== drop.flats || uncovered !== drop.uncovered) {
    const next = { ...drop, flats, uncovered };
    if (flats !== drop.landed) {
      next.phase = reduced || !flats ? 'rest' : 'raised';
      if (uncovered) {
        next.landed = flats;
        next.hold = drop.uncovered ? HOLD_MS : HOLD_AFTER_RETURN_MS;
        next.run = drop.run + 1;
      }
    } else if (drop.flats !== drop.landed && drop.phase === 'raised') {
      // Changed and changed back, all under the sheet: nothing to announce.
      next.phase = 'poised';
    }
    setDrop(next);
  }

  const { phase, hold, run } = drop;
  const waiting = drop.flats !== drop.landed;
  useEffect(() => {
    if (phase === 'rest' || waiting) return;
    const [next, wait]: [PinPhase, number] =
      phase === 'raised'
        ? ['poised', hold]
        : phase === 'poised'
          ? ['falling', POISE_MS]
          : ['rest', FALL_MS];
    const timer = setTimeout(() => setDrop((prev) => ({ ...prev, phase: next })), wait);
    return () => clearTimeout(timer);
  }, [phase, waiting, hold, run]);

  return phase;
}
