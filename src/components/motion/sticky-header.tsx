"use client";

import { useState } from "react";
import { motion, useMotionValueEvent, useScroll, useReducedMotion } from "motion/react";

import { DURATION, EASE_OUT } from "@/lib/motion";

/**
 * The header, stuck to the top of the window and reacting to scroll.
 *
 * Two things change once the page has moved past ~24px: the bar tightens
 * its vertical padding, and it gains a backdrop blur plus a real shadow so
 * content scrolling underneath stays readable. At rest it is flush with
 * the sheet and has neither.
 *
 * The threshold is deliberately small but not zero. At zero the header
 * flickers between states while someone nudges the page a pixel with a
 * trackpad; 24px is past any accidental scroll.
 *
 * `useMotionValueEvent` rather than a scroll listener in an effect: Motion
 * reads the scroll position off its own rAF loop, so this does not add a
 * second listener racing React's render.
 *
 * Sticky is kept even under `prefers-reduced-motion` — a header that stays
 * put is a navigation affordance, not an animation. Only the transition
 * between the two states is dropped.
 */
export function StickyHeader({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const { scrollY } = useScroll();
  const [condensed, setCondensed] = useState(false);

  useMotionValueEvent(scrollY, "change", (y) => {
    const next = y > 24;
    /* Guarded so a scroll gesture does not schedule a render per frame. */
    setCondensed((current) => (current === next ? current : next));
  });

  return (
    <motion.div
      /* `top-0` on a sticky element inside the sheet keeps it level with
         the sheet's inner border rather than the window edge. */
      className="sticky top-0 z-40"
      animate={{
        backgroundColor: condensed
          ? "color-mix(in oklab, var(--paper-raised) 82%, transparent)"
          : "color-mix(in oklab, var(--paper-raised) 100%, transparent)",
        boxShadow: condensed ? "var(--elev-2)" : "0 0 0 0 rgb(0 0 0 / 0)",
      }}
      transition={
        reduced ? { duration: 0 } : { duration: DURATION.fast, ease: EASE_OUT }
      }
      style={{
        backdropFilter: condensed ? "blur(10px) saturate(1.4)" : "none",
        WebkitBackdropFilter: condensed ? "blur(10px) saturate(1.4)" : "none",
      }}
      data-condensed={condensed || undefined}
    >
      {children}
    </motion.div>
  );
}
