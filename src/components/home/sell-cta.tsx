"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import Magnet from "@/components/reactbits/Magnet";

/**
 * The other half of the marketplace.
 *
 * The hero invites you to search, which only speaks to buyers. Nothing is
 * there to buy unless students list things, so the selling side needs its
 * own invitation rather than a nav link that reads "Sell".
 *
 * `magnetStrength={5}` because the pull is `dx / strength` — the library's
 * default of 2 drags the control halfway to the cursor, which on a text
 * link reads as a bug. Five plus an 8px ceiling gives a lean toward the
 * pointer you feel more than see. Magnet checks `prefers-reduced-motion`
 * itself and stays put when it is set.
 *
 * The destination is a prop because a demonstration build has no listing
 * flow to send anyone to, and this is a Client Component — it cannot read
 * the server-only build flag itself.
 */
export function SellCta({
  href = "/sell",
  label = "Or list something you\u2019re done with",
}: {
  href?: string;
  label?: string;
}) {
  return (
    <Magnet padding={70} magnetStrength={5} maxOffset={8}>
      <Link
        href={href}
        className="group/sell inline-flex items-center gap-1.5 rounded-[calc(var(--radius)*0.8)] text-sm font-medium text-ink-soft underline decoration-rule-strong underline-offset-4 transition-colors hover:text-ink hover:decoration-marigold"
      >
        {label}
        <ArrowUpRight
          aria-hidden
          className="size-3.5 transition-transform duration-200 group-hover/sell:-translate-y-0.5 group-hover/sell:translate-x-0.5"
        />
      </Link>
    </Magnet>
  );
}
