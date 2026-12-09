/**
 * One timing vocabulary for the whole site.
 *
 * Scattered durations are what make an interface feel built by several
 * people: a 200ms hover next to a 500ms reveal next to a 1s fade reads as
 * carelessness even when nobody can say why. Everything that moves imports
 * from here.
 *
 * No `server-only`: these are plain constants and Client Components need
 * them.
 */

/** Decelerating. Fast at the start, settling at the end — the curve of
 *  something arriving rather than something being dragged. */
export const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

/** For things leaving, which should go quicker than they came. */
export const EASE_IN: [number, number, number, number] = [0.4, 0, 1, 1];

export const DURATION = {
  /** Hover, press, colour changes. Below ~150ms reads as instant. */
  fast: 0.18,
  /** The default for anything entering. */
  base: 0.42,
  /** Hero-scale moves only. Past ~700ms a page feels like it is loading. */
  slow: 0.6,
} as const;

/**
 * Spring for anything a person is directly manipulating. Tuned stiff and
 * well-damped: at damping 26 it settles without the wobble that makes an
 * interface feel like jelly, which is the usual failure of spring physics
 * applied to UI rather than to games.
 */
export const SPRING = {
  type: "spring",
  stiffness: 320,
  damping: 26,
  mass: 0.9,
} as const;

/** Gap between items in a staggered group. 60ms is the point where a grid
 *  reads as "dealt out" rather than as "slow to load". */
export const STAGGER = 0.06;
