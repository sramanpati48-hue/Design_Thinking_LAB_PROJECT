import Link from "next/link";

/**
 * The wordmark, set as a miniature title block: name, rule, caption. Ink, not
 * marigold — marigold is spent on the primary action (DESIGN.md).
 */
export function Brand() {
  return (
    <Link href="/" className="group/brand -m-1 block rounded-sm p-1">
      <span className="font-display text-h3 font-bold tracking-tight text-ink sm:text-[1.3rem]">
        CampusCart
      </span>
      <span className="mt-0.5 hidden border-t border-rule pt-0.5 text-label font-medium text-ink-faint sm:block">
        Second-hand, on campus
      </span>
    </Link>
  );
}
