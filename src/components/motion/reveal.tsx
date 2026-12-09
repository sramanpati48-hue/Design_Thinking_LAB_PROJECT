"use client";

import { motion, useReducedMotion, type Variants } from "motion/react";

import { DURATION, EASE_OUT, STAGGER } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * Scroll reveals.
 *
 * Two rules hold everywhere in this file:
 *
 * 1. **`once: true`.** Content that re-animates every time it scrolls back
 *    into view is the single most irritating thing on a long page. You read
 *    something, scroll down, scroll back, and it fades at you again.
 *
 * 2. **Only `opacity` and `transform`.** Both are composited, so a reveal
 *    costs no layout and no paint. Animating height or margin here would
 *    reflow the document on every frame of every card.
 *
 * The travel is 20px, not the 50px most examples use. A long slide looks
 * dramatic on one hero and ridiculous on a grid of sixty listings, and this
 * component is mostly used on grids.
 *
 * Under `prefers-reduced-motion` these render as plain elements with no
 * wrapper and no initial state — not a faster animation, no animation. The
 * content is simply there.
 */

export function Reveal({
  children,
  className,
  delay = 0,
  /** How far it travels. `none` fades only — for things that must not
   *  move, like a heading that would otherwise shift under the eye. */
  distance = 20,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  distance?: number;
}) {
  const reduced = useReducedMotion();

  if (reduced) return <div className={className}>{children}</div>;

  return (
    <motion.div
      /* The noscript rule in the root layout keys off this attribute, so a
         reader without JavaScript gets the content rather than a blank
         page of invisible elements. */
      data-reveal
      className={className}
      initial={{ opacity: 0, y: distance }}
      whileInView={{ opacity: 1, y: 0 }}
      /* The negative bottom margin starts the reveal ~80px before the
         element's top edge reaches the viewport, so it is already settling
         by the time it is properly on screen. Revealing exactly at the
         fold means the reader watches it happen, which is the wrong place
         for their attention. */
      viewport={{ once: true, amount: 0.15, margin: "0px 0px -80px 0px" }}
      transition={{ duration: DURATION.base, delay, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}

const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: STAGGER, delayChildren: 0.04 } },
};

const child: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: DURATION.base, ease: EASE_OUT },
  },
};

/**
 * A grid or list whose children arrive one after another.
 *
 * Renders a real `<ul>`, and `StaggerItem` a real `<li>`: a grid of
 * listings is a list, and swapping in divs to make the animation simpler
 * would cost the screen-reader user the item count.
 */
export function StaggerList({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();

  if (reduced) return <ul className={className}>{children}</ul>;

  return (
    <motion.ul
      data-reveal
      className={className}
      variants={container}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.05, margin: "0px 0px -60px 0px" }}
    >
      {children}
    </motion.ul>
  );
}

export function StaggerItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();

  if (reduced) return <li className={className}>{children}</li>;

  return (
    <motion.li data-reveal className={cn(className)} variants={child}>
      {children}
    </motion.li>
  );
}

/**
 * The same stagger, but triggered on mount rather than on scroll — for the
 * hero, which is already in view when the page loads. Using `whileInView`
 * there would mean the viewport check races the first paint, and the hero
 * sometimes just appears.
 */
export function MountStagger({
  children,
  className,
  delayChildren = 0.08,
}: {
  children: React.ReactNode;
  className?: string;
  delayChildren?: number;
}) {
  const reduced = useReducedMotion();

  if (reduced) return <div className={className}>{children}</div>;

  return (
    <motion.div
      data-reveal
      className={className}
      variants={{
        hidden: {},
        show: { transition: { staggerChildren: STAGGER * 1.4, delayChildren } },
      }}
      initial="hidden"
      animate="show"
    >
      {children}
    </motion.div>
  );
}

/** A line of the hero. Inherits its state from the MountStagger above it —
 *  Motion propagates variants down, so this needs no props. */
export function MountItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();

  if (reduced) return <div className={className}>{children}</div>;

  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: 14 },
        show: {
          opacity: 1,
          y: 0,
          transition: { duration: DURATION.slow, ease: EASE_OUT },
        },
      }}
    >
      {children}
    </motion.div>
  );
}
