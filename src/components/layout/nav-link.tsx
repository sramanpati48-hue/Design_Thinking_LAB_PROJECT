"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/**
 * A top-level navigation item. The active one is marigold with a 2px rule
 * beneath it — one of the three places marigold is allowed to appear.
 */
export function NavLink({
  href,
  children,
  exact = false,
}: {
  href: string;
  children: React.ReactNode;
  exact?: boolean;
}) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group/nav relative inline-flex items-center gap-1.5 rounded-sm px-1 py-2 text-sm font-medium transition-colors",
        active ? "text-marigold-deep" : "text-ink-soft hover:text-ink",
      )}
    >
      {children}
      {/* The rule wipes in from the left on hover and sits permanently
          under the active item. `scaleX` from a left origin, not a width
          change — the width version animates layout on every frame and
          judders on a slow machine.

          The active item renders at scale 1 with no transition, so
          arriving on a page does not animate the indicator into place
          after the fact. */}
      <span
        aria-hidden
        className={cn(
          "absolute inset-x-0 -bottom-px h-0.5 origin-left bg-marigold transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
          active ? "scale-x-100" : "scale-x-0 group-hover/nav:scale-x-100",
        )}
      />
    </Link>
  );
}
