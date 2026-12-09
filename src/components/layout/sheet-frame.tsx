import { cn } from "@/lib/utils";

/**
 * The drawing sheet.
 *
 * Two nested hairlines, 4px apart — the double border every engineering
 * sheet carries. It is two elements rather than one element with an inset
 * shadow so that rules drawn *inside* the sheet (the header's underline, a
 * title block's dividers) terminate at the inner border instead of running
 * across it. That join is the whole point of the device.
 *
 * **Two class slots, and they are not interchangeable.** Anything to do
 * with the sheet's own size and placement — width, max-width, centring —
 * belongs on the outer element via `className`. Anything to do with laying
 * out the content belongs on the inner one via `innerClassName`.
 *
 * This used to take a single `className` that went to the inner element,
 * and the page layout passed `max-w-6xl mx-auto` through it. Below 1152px
 * nothing looked wrong, because the inner element filled its parent
 * anyway. Above it the inner box stopped growing while the outer sheet
 * kept stretching to the window, so the 4px gap opened into a 100px one
 * down both sides and the double border stopped reading as a double
 * border at all.
 */
export function SheetFrame({
  children,
  className,
  innerClassName,
}: {
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
}) {
  return (
    <div className={cn("sheet p-1", className)}>
      {/* The radius steps inward by the 4px gap between the two
          hairlines, or the inner corner cuts across the outer one
          instead of sitting concentrically inside it. */}
      <div
        className={cn(
          "grain relative rounded-[calc(var(--radius)-4px)] border border-rule",
          innerClassName,
        )}
      >
        {children}
      </div>
    </div>
  );
}
