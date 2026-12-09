"use client";

import ClickSpark from "@/components/reactbits/ClickSpark";

/**
 * A marigold spark wherever you click, anywhere on the site.
 *
 * This is the cheapest real interactivity on the page: every click in the
 * app gets an acknowledgement, including the ones on elements that have no
 * hover or press state of their own. It costs one canvas and no
 * dependencies, and it draws nothing until a click happens.
 *
 * Deliberately restrained — 8 sparks over 380ms at 14px. The library's
 * defaults throw a much bigger burst, which is fun once and tiring by the
 * tenth click. Motion on a high-frequency interaction has to be quiet or
 * it becomes noise.
 *
 * `layer="front"`, not "back": the spark layer is already
 * `pointer-events-none`, so it cannot intercept a click either way, and
 * "back" renders it at `z-index: -1` inside the component's own `isolate`
 * wrapper — behind the opaque sheet, where no spark is ever visible.
 *
 * `min-h-dvh` on the wrapper because it defaults to `h-full`, which
 * resolves against a content-height body; the click listener is bound to
 * this element, so anywhere it fails to cover is a dead zone.
 *
 * ClickSpark checks `prefers-reduced-motion` itself and draws nothing
 * when it is set.
 */
export function SiteClickSpark({ children }: { children: React.ReactNode }) {
  return (
    <ClickSpark
      sparkColor="var(--marigold)"
      sparkCount={8}
      sparkSize={14}
      sparkRadius={18}
      sparkWidth={2}
      duration={380}
      easing="ease-out"
      layer="front"
      className="min-h-dvh"
    >
      {children}
    </ClickSpark>
  );
}
