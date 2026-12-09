"use client";

import { useEffect } from "react";
import { useAnimate, useReducedMotion } from "motion/react";

const SESSION_KEY = "campuscart:ruled";

/**
 * The one piece of motion nobody asks for.
 *
 * On the first page of a session, the rule under the header draws itself left
 * to right — the sheet being ruled before anything is written on it. It runs
 * once, takes 340ms, and then fades out to leave the ordinary hairline.
 *
 * An earlier version drew the border of the whole page sheet. On any real
 * page the sheet is taller than the window, so three of its four sides drew
 * off-screen. One line that is always visible beats four that are not.
 *
 * Driven imperatively rather than through state: `sessionStorage` cannot be
 * read while rendering on the server, and deciding in an effect with
 * `setState` would cost a second render of the whole header to show a line
 * that lasts a third of a second.
 */
export function HeaderRuleDraw() {
  const prefersReducedMotion = useReducedMotion();
  const [scope, animate] = useAnimate<HTMLSpanElement>();

  useEffect(() => {
    if (prefersReducedMotion) return;
    if (sessionStorage.getItem(SESSION_KEY)) return;
    sessionStorage.setItem(SESSION_KEY, "1");

    const sequence = animate([
      [scope.current, { opacity: 1 }, { duration: 0 }],
      [scope.current, { scaleX: [0, 1] }, { duration: 0.34, ease: [0.22, 1, 0.36, 1] }],
      [scope.current, { opacity: 0 }, { duration: 0.24, delay: 0.04, ease: "linear" }],
    ]);

    return () => sequence.stop();
  }, [animate, prefersReducedMotion, scope]);

  /* Starts invisible and stays invisible unless the sequence above runs. */
  return (
    <span
      ref={scope}
      aria-hidden
      className="pointer-events-none absolute inset-x-0 -bottom-px h-px origin-left scale-x-0 bg-ink opacity-0"
    />
  );
}
