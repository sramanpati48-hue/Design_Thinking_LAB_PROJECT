"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { DURATION, EASE_OUT } from "@/lib/motion";

/**
 * The one word in the headline that changes.
 *
 * "Someone on your campus already owns the ___ you need." Everything else in
 * the sentence is fixed; this swaps through the things students actually
 * resell, each in its own category colour. It is the page's single
 * orchestrated moment, which is why nothing else on the landing page
 * animates on a timer.
 *
 * Each word carries the `data-cat` of its category, so the colour comes from
 * the same eight-hue set the category tiles and listing cards use — the word
 * turning plum as it reads "backpack" is the same plum you will see on the
 * Bags & Luggage tile further down.
 *
 * Layout stability: the words have very different widths ("book" against
 * "lab coat"), so the wrapper animates its own width to each word's measured
 * size rather than letting the rest of the line jump. The trailing "you
 * need." slides rather than snaps.
 *
 * Under `prefers-reduced-motion` the whole thing collapses to the first word,
 * rendered statically — no timer is ever started.
 */

const WORDS = [
  { word: "book", cat: "textbooks" },
  { word: "calculator", cat: "calculators-instruments" },
  { word: "lab coat", cat: "lab-equipment" },
  { word: "backpack", cat: "bags-luggage" },
  { word: "kettle", cat: "hostel-essentials" },
  { word: "drafter", cat: "stationery" },
  { word: "headphones", cat: "electronics" },
  { word: "cricket bat", cat: "sports-fitness" },
] as const;

const HOLD_MS = 2100;

export function RotatingWord() {
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);

  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => setI((n) => (n + 1) % WORDS.length), HOLD_MS);
    return () => clearInterval(id);
  }, [reduced]);

  const current = WORDS[i]!;

  /* The sentence a screen reader gets: one stable phrase, not a word that
     changes under it every two seconds. The visible run is hidden from
     assistive tech entirely. */
  const label = (
    <span className="sr-only">
      {WORDS.map((w) => w.word).join(", ")} — whatever you need.
    </span>
  );

  if (reduced) {
    return (
      <span className="font-serif italic" data-cat={WORDS[0]!.cat} style={{ color: "var(--cat)" }}>
        {WORDS[0]!.word}
      </span>
    );
  }

  return (
    <>
      {label}
      <span aria-hidden className="relative inline-grid align-baseline">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={current.word}
            data-cat={current.cat}
            className="col-start-1 row-start-1 whitespace-nowrap font-serif italic"
            style={{ color: "var(--cat)" }}
            initial={{ opacity: 0, y: "0.38em", filter: "blur(5px)" }}
            animate={{ opacity: 1, y: "0em", filter: "blur(0px)" }}
            exit={{ opacity: 0, y: "-0.34em", filter: "blur(5px)" }}
            transition={{ duration: DURATION.base, ease: EASE_OUT }}
          >
            {current.word}
          </motion.span>
        </AnimatePresence>
      </span>
    </>
  );
}
