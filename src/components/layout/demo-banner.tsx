import { FlaskConical } from "lucide-react";

import { DEMO } from "@/lib/demo/mode";
import { resetDemo } from "@/app/actions/demo";

/**
 * Says plainly that this is a demonstration.
 *
 * A marketplace that looks real and is not is worth labelling: someone
 * landing here should not try to buy a textbook from a student who never
 * listed one. Rendered server-side from the build flag, so it cannot be
 * dismissed into a state where the page looks live.
 */
export function DemoBanner() {
  if (!DEMO) return null;

  return (
    <div className="flex items-start gap-2.5 border-b border-rule bg-marigold-wash px-4 py-2.5 sm:px-6">
      <FlaskConical aria-hidden className="mt-0.5 size-4 shrink-0 text-marigold-deep" />
      <div className="text-sm leading-relaxed text-ink">
        <span className="font-medium">Demonstration build.</span>{" "}
        <span className="text-ink-soft">
          The catalogue is sample data and every visitor is signed in as the same student. Your
          cart and orders are kept in your own browser, so nothing you do here is visible to
          anyone else or kept after the cookie expires. Listing, reporting and moderation are
          switched off.
        </span>{" "}
        <form action={resetDemo} className="inline">
          <button
            type="submit"
            className="rounded-sm underline decoration-marigold underline-offset-2 transition-colors hover:text-marigold-deep"
          >
            Start the demo over
          </button>
        </form>
      </div>
    </div>
  );
}
