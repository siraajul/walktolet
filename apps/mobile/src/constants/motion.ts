import { Easing, type WithSpringConfig, type WithTimingConfig } from 'react-native-reanimated';

/**
 * Motion tokens.
 *
 * The rule this follows, borrowed from Motion's transition guidance: anything
 * the finger caused is a **spring**, because a spring can absorb the gesture's
 * velocity and finish where the physics says it should. Anything the app
 * caused on its own — a sheet, a fade, a colour change — is a **tween**, so it
 * lands at a time the eye can predict.
 *
 * Springs are described by how they *look*, not by stiffness and damping,
 * which are impossible to reason about at the call site. `bounce` is the same
 * idea as Motion's: 0 settles dead, 1 oscillates for a long time. The
 * conversions below are the standard mapping from a visual duration and a
 * bounce factor onto the mass–stiffness–damping Reanimated actually wants.
 */

/** Converts a visual duration in ms and a 0–1 bounce into a spring. */
function spring(visualDurationMs: number, bounce: number): WithSpringConfig {
  return {
    mass: 1,
    // Reanimated 4 accepts these directly and derives the rest, which keeps
    // the two numbers here honest rather than approximated by hand.
    duration: visualDurationMs,
    dampingRatio: 1 - bounce,
  };
}

export const Spring = {
  /** Buttons and chips under a finger. Fast, barely overshoots. */
  press: spring(220, 0.1),
  /** Something arriving that should feel physical — a card, a pin, a sheet. */
  enter: spring(420, 0.35),
  /** The celebratory one. Used sparingly; it is loud. */
  pop: spring(520, 0.55),
  /** Layout settling after a list reorders. Calm, no overshoot. */
  settle: spring(340, 0),
} as const satisfies Record<string, WithSpringConfig>;

/**
 * Tweens. Durations sit either side of Motion's 300 ms default: quick enough
 * that nothing feels laggy, slow enough that nothing flashes.
 */
export const Timing = {
  instant: { duration: 120, easing: Easing.out(Easing.quad) },
  quick: { duration: 200, easing: Easing.out(Easing.cubic) },
  base: { duration: 300, easing: Easing.bezier(0.22, 1, 0.36, 1) },
  slow: { duration: 480, easing: Easing.bezier(0.22, 1, 0.36, 1) },
} as const satisfies Record<string, WithTimingConfig>;

/**
 * Delay between items in a list so they arrive as a wave rather than a wall.
 *
 * Capped deliberately: past roughly the sixth item the delay stops reading as
 * choreography and starts reading as the app being slow, and on a long list
 * the last card would arrive seconds after the first.
 */
export const STAGGER_MS = 45;
export const STAGGER_MAX = 6;

export function staggerDelay(index: number): number {
  return Math.min(index, STAGGER_MAX) * STAGGER_MS;
}

/** How far a card travels on entry. Short — long slides read as sluggish. */
export const ENTER_OFFSET = 18;

/** Scale a pressable shrinks to. Small enough to feel, too small to notice. */
export const PRESS_SCALE = 0.97;

/** A hung board losing its swing: slow, and badly damped on purpose. */
export const SWING = spring(1500, 0.82);
