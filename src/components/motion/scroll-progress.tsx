"use client";

import { motion, useReducedMotion, useScroll, useSpring } from "motion/react";

/**
 * A marigold hairline across the top of the sheet, tracking how far down
 * the page you are.
 *
 * Driven straight off `scrollYProgress` through a spring, so it lags the
 * scroll by a few frames and catches up. Bound rigidly to the scroll
 * position it looks mechanical; the spring is what makes it feel attached
 * to something with weight.
 *
 * `scaleX` with `transform-origin: left`, never `width`. Animating width
 * would lay out the document on every frame of every scroll — the single
 * most expensive mistake available in a progress bar.
 *
 * It is `aria-hidden`: the scrollbar already tells assistive technology
 * where you are, and a second, less precise announcement of the same fact
 * is noise.
 */
export function ScrollProgress() {
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  /* The bar itself is information, not decoration, so it stays under
     reduced motion — but it tracks scroll exactly instead of springing. */
  const progress = reduced ? scrollYProgress : scaleX;

  return (
    <motion.div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 origin-left bg-marigold"
      style={{ scaleX: progress }}
    />
  );
}
