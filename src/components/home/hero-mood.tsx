"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { createContext, useContext, useEffect, useState } from "react";
import { DURATION, EASE_OUT } from "@/lib/motion";

/**
 * The hero's colour, driven by the word that rotates in the headline.
 *
 * Every few seconds the headline names a different thing a student might be
 * after, and the whole hero shifts to that category's hue at the same moment:
 * the word, the wash behind the image cloud, and the rule under the sell
 * link. The eight hues are the same ones the category strip and the product
 * renders use, so "backpack" turning plum is the plum you meet again on the
 * Bags & Luggage tile.
 *
 * One provider owns the timer. Putting `data-cat` on a wrapper means the
 * colour reaches every descendant through `--cat` without any of them
 * subscribing to anything — the word and the wash just read a variable.
 *
 * Under `prefers-reduced-motion` the rotation never starts: the hero settles
 * on the first word and its colour, and stays there.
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

const HOLD_MS = 2600;

const MoodContext = createContext<{ index: number; still: boolean }>({ index: 0, still: true });

export function HeroMood({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => setIndex((n) => (n + 1) % WORDS.length), HOLD_MS);
    return () => clearInterval(id);
  }, [reduced]);

  return (
    <MoodContext.Provider value={{ index, still: !!reduced }}>
      {/* The hue for everything below, and a slow fade so the colour drifts
          between categories rather than snapping. */}
      <div
        data-cat={WORDS[index]!.cat}
        className="contents transition-colors duration-700"
        style={{ transitionProperty: "color" }}
      >
        {children}
      </div>
    </MoodContext.Provider>
  );
}

/** The wash behind the image cloud, in the current category's hue. */
export function HeroWash() {
  const { index, still } = useContext(MoodContext);
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <AnimatePresence initial={false}>
        <motion.div
          key={still ? "static" : WORDS[index]!.cat}
          data-cat={WORDS[index]!.cat}
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(68% 58% at 82% 4%, color-mix(in oklab, var(--cat) 26%, transparent), transparent 72%)",
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.9, ease: EASE_OUT }}
        />
      </AnimatePresence>
    </div>
  );
}

/**
 * The rotating word.
 *
 * Every word is rendered into the same grid cell, the inactive ones kept in
 * flow but invisible, so the cell is always as wide as the longest word and
 * the headline's line breaks never move. Sizing the cell to the active word
 * instead reflowed the whole paragraph eight times a minute, which is exactly
 * as distracting as it sounds.
 */
export function RotatingWord() {
  const { index, still } = useContext(MoodContext);
  const current = WORDS[index]!;

  if (still) {
    return (
      <span data-cat={WORDS[0]!.cat} className="font-serif italic text-[var(--cat)]">
        {WORDS[0]!.word}
      </span>
    );
  }

  return (
    <>
      <span className="sr-only">{WORDS.map((w) => w.word).join(", ")} — whatever you need.</span>
      <span aria-hidden className="relative inline-grid align-baseline">
        {WORDS.map((w) => (
          <span
            key={`reserve-${w.word}`}
            className="invisible col-start-1 row-start-1 whitespace-nowrap font-serif italic"
          >
            {w.word}
          </span>
        ))}
        <AnimatePresence initial={false}>
          <motion.span
            key={current.word}
            /* Each word owns its colour rather than inheriting --cat from the
               provider. During the cross-fade the outgoing word is still in
               the DOM, and inheriting would repaint it in the incoming
               category's hue the instant the index changed — so "book" spent
               its whole exit coloured as a calculator. */
            data-cat={current.cat}
            className="col-start-1 row-start-1 whitespace-nowrap font-serif italic text-[var(--cat)]"
            initial={{ opacity: 0, y: "0.38em", filter: "blur(5px)" }}
            animate={{ opacity: 1, y: "0em", filter: "blur(0px)" }}
            exit={{ opacity: 0, y: "-0.34em", filter: "blur(5px)", position: "absolute" }}
            transition={{ duration: DURATION.base, ease: EASE_OUT }}
          >
            {current.word}
          </motion.span>
        </AnimatePresence>
      </span>
    </>
  );
}
