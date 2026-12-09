import Link from "next/link";
import { X } from "lucide-react";
import { conditionLabel } from "@/lib/format";
import { browseHref, hasActiveFilters, type BrowseParams } from "@/lib/browse-params";

/**
 * Every narrowing currently applied, each removable on its own. Without this
 * a student who filtered three times has no way back except the browser's
 * back button, and no way to see why a shelf looks empty.
 */
export function ActiveFilters({
  params,
  categoryName,
}: {
  params: BrowseParams;
  categoryName: string | null;
}) {
  if (!hasActiveFilters(params)) return null;

  const chips: { key: string; label: string; href: string }[] = [];

  if (params.category && categoryName) {
    chips.push({
      key: "category",
      label: categoryName,
      href: browseHref(params, { category: "" }),
    });
  }

  for (const condition of params.condition) {
    chips.push({
      key: `condition-${condition}`,
      label: conditionLabel(condition),
      href: browseHref(params, {
        condition: params.condition.filter((value) => value !== condition),
      }),
    });
  }

  for (const department of params.department) {
    chips.push({
      key: `department-${department}`,
      label: department,
      href: browseHref(params, {
        department: params.department.filter((value) => value !== department),
      }),
    });
  }

  if (params.min !== undefined || params.max !== undefined) {
    const label =
      params.min !== undefined && params.max !== undefined
        ? `₹${params.min} to ₹${params.max}`
        : params.min !== undefined
          ? `₹${params.min} and up`
          : `Under ₹${params.max}`;
    chips.push({
      key: "price",
      label,
      href: browseHref(params, { min: undefined, max: undefined }),
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <Link
          key={chip.key}
          href={chip.href}
          className="inline-flex items-center gap-1.5 rounded-sm border border-rule bg-paper-sunk py-1 pl-2.5 pr-1.5 text-label text-ink transition-colors hover:border-rule-strong"
        >
          {chip.label}
          <X className="size-3 text-ink-faint" aria-hidden />
          <span className="sr-only">Remove this filter</span>
        </Link>
      ))}
      {chips.length > 1 && (
        <Link
          href={browseHref(params, {
            category: "",
            condition: [],
            department: [],
            min: undefined,
            max: undefined,
          })}
          className="rounded-sm px-1 text-label text-ink-soft underline underline-offset-2 hover:text-ink"
        >
          Clear all
        </Link>
      )}
    </div>
  );
}
