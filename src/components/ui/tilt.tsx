"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

/**
 * A card that leans toward the pointer.
 *
 * The effect is three things together, and it reads as cheap if any one of
 * them is missing: a small rotation on two axes, a shadow that grows as the
 * card lifts, and a specular highlight that tracks the cursor. Rotation on
 * its own looks like a bug.
 *
 * MAX_TILT is 5 degrees. The instinct is to go further; past about seven the
 * text on the far edge starts to blur under the GPU's sampling and the card
 * reads as a gimmick rather than as an object.
 *
 * Three ways this turns itself off:
 *
 *   - `prefers-reduced-motion`. Vestibular triggers are the whole reason
 *     that setting exists, and a plane rotating under the cursor is exactly
 *     the kind of motion it means. The CSS catches transitions globally;
 *     this is driven by pointer events, so it has to check for itself.
 *   - `hover: none`. On a touchscreen there is no hover state to leave, so
 *     a tilted card would stay tilted after a tap.
 *   - While the card has keyboard focus inside it. Tilting a card someone
 *     is tabbing through moves the focus ring out from under them.
 *
 * Everything is written to CSS custom properties rather than to `style`
 * directly, so the transform itself stays in the stylesheet and the
 * compositor handles it without a style recalculation per frame.
 */
const MAX_TILT = 5;

export function Tilt({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const motionOk = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const canHover = window.matchMedia("(hover: hover) and (pointer: fine)");
    const sync = () => setEnabled(motionOk.matches && canHover.matches);

    sync();
    motionOk.addEventListener("change", sync);
    canHover.addEventListener("change", sync);
    return () => {
      motionOk.removeEventListener("change", sync);
      canHover.removeEventListener("change", sync);
    };
  }, []);

  const reset = useCallback(() => {
    cancelAnimationFrame(frame.current);
    const node = ref.current;
    if (!node) return;
    node.style.setProperty("--tilt-x", "0deg");
    node.style.setProperty("--tilt-y", "0deg");
    node.style.setProperty("--tilt-lift", "0px");
    node.style.setProperty("--glare", "0");
  }, []);

  const onPointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!enabled) return;
      const node = ref.current;
      if (!node) return;

      /* Reading the rectangle is a layout read; batching the write into the
         next frame keeps it from interleaving with paint on every move. */
      const rect = node.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width;
      const py = (event.clientY - rect.top) / rect.height;

      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        /* Centre of the card is 0; edges are ±1. Y is negated because
           pushing the pointer down should tip the top toward you. */
        node.style.setProperty("--tilt-y", `${(px - 0.5) * 2 * MAX_TILT}deg`);
        node.style.setProperty("--tilt-x", `${-(py - 0.5) * 2 * MAX_TILT}deg`);
        node.style.setProperty("--tilt-lift", "-4px");
        node.style.setProperty("--glare", "1");
        node.style.setProperty("--glare-x", `${px * 100}%`);
        node.style.setProperty("--glare-y", `${py * 100}%`);
      });
    },
    [enabled],
  );

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  return (
    <div
      ref={ref}
      onPointerMove={onPointerMove}
      onPointerLeave={reset}
      /* A focus anywhere inside flattens the card, so the focus ring does
         not drift while someone is tabbing. */
      onFocusCapture={reset}
      className={cn("tilt", enabled && "tilt-live", className)}
    >
      {children}
      {/* The highlight. `pointer-events-none` matters: without it this sits
          over the card's link and swallows the click. */}
      <span aria-hidden className="tilt-glare" />
    </div>
  );
}
