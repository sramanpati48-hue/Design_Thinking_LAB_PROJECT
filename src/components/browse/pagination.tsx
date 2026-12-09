import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { browseHref, type BrowseParams } from "@/lib/browse-params";
import { cn } from "@/lib/utils";

export function Pagination({
  params,
  page,
  pageCount,
}: {
  params: BrowseParams;
  page: number;
  pageCount: number;
}) {
  if (pageCount <= 1) return null;

  const previous = page > 1 ? browseHref(params, { page: page - 1 }) : null;
  const next = page < pageCount ? browseHref(params, { page: page + 1 }) : null;

  return (
    <nav
      aria-label="Pages of results"
      className="mt-8 flex items-center justify-between gap-4 border-t border-rule pt-4"
    >
      <Step href={previous} rel="prev">
        <ChevronLeft className="size-4" aria-hidden />
        Previous
      </Step>
      <p className="text-label text-ink-faint" data-numeric>
        Page {page} of {pageCount}
      </p>
      <Step href={next} rel="next">
        Next
        <ChevronRight className="size-4" aria-hidden />
      </Step>
    </nav>
  );
}

function Step({
  href,
  rel,
  children,
}: {
  href: string | null;
  rel: "prev" | "next";
  children: React.ReactNode;
}) {
  const className = cn(
    "inline-flex h-8 items-center gap-1 rounded-sm border px-2.5 text-sm font-medium transition-colors",
    href
      ? "border-rule text-ink hover:border-rule-strong hover:bg-paper-sunk"
      : "border-transparent text-ink-faint",
  );

  /* A disabled control that is still focusable is a keyboard trap at the end
     of a list. When there is nowhere to go, this is text. */
  if (!href) {
    return (
      <span className={className} aria-hidden>
        {children}
      </span>
    );
  }

  return (
    <Link href={href} rel={rel} className={className}>
      {children}
    </Link>
  );
}
