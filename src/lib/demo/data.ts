import "server-only";

import type {
  CategoryOption, CategoryStripItem, ListingCardData, ListingDetail,
  MarketplaceTotals, OwnListing,
} from "@/lib/queries";
import type { BrowseParams } from "@/lib/browse-params";
import type { SearchResult } from "@/lib/search";

import raw from "./catalogue.json";

/**
 * The committed catalogue, used instead of the database when DEMO is set.
 *
 * Produced by scripts/snapshot-demo.ts, which calls the real query functions,
 * so every shape here is what the pages already expect. JSON has no date
 * type, so the ISO strings are revived on load — a listing's `createdAt` is
 * formatted as a date by the cards and would otherwise render as a string.
 */
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

function revive<T>(value: T): T {
  if (typeof value === "string") return (ISO.test(value) ? new Date(value) : value) as T;
  if (Array.isArray(value)) return value.map(revive) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = revive(v);
    return out as T;
  }
  return value;
}

type Snapshot = {
  listings: ListingCardData[];
  details: Record<string, ListingDetail>;
  categoryStrip: CategoryStripItem[];
  categoryOptions: CategoryOption[];
  totals: MarketplaceTotals;
  departments: string[];
  priceBounds: { min: number; max: number };
  demoUser: {
    id: string; name: string; email: string; rollNumber: string;
    department: string; hostel: string | null; phone: string | null;
    upiId: string | null; role: string; image: string | null;
    emailVerified: boolean; createdAt: Date; updatedAt: Date;
  };
  ownListings: OwnListing[];
  sellerOf: Record<string, string>;
};

export const catalogue = revive(raw as unknown as Snapshot);

/** Every visitor of a demo build is this seeded student. */
export const demoUser = catalogue.demoUser;

export const demoListings = (gone?: Set<string>) =>
  gone?.size ? catalogue.listings.filter((l) => !gone.has(l.slug)) : catalogue.listings;
export const demoDetail = (slug: string) => catalogue.details[slug] ?? null;
export const demoSellerOf = (slug: string) => catalogue.sellerOf[slug] ?? "";

/** Forms post a product id; the demo state is keyed by slug. */
const BY_ID = new Map(Object.values(catalogue.details).map((d) => [d.id, d.slug]));
export const demoSlugForId = (id: string) => BY_ID.get(id) ?? null;

export function demoRelated(
  categorySlug: string,
  excludeId: string,
  limit: number,
  gone?: Set<string>,
) {
  return catalogue.listings
    .filter((l) => !gone?.has(l.slug))
    .filter((l) => l.id !== excludeId
      && (l.category.slug === categorySlug || l.category.parent?.slug === categorySlug))
    .slice(0, limit);
}

/**
 * Browse, filtered and sorted in memory.
 *
 * The real implementation is a Postgres full-text query with a trigram index
 * for typo tolerance. That cannot be reproduced here, so matching is a plain
 * case-insensitive substring over the title, description and category. The
 * filters, sorts, paging and counts behave exactly as they do live.
 */
const PAGE_SIZE = 12;

export function demoSearch(params: BrowseParams, gone?: Set<string>): SearchResult {
  /* Reserved and sold listings leave the catalogue, exactly as the real
     query's `status: "ACTIVE"` filter does. */
  let rows = gone?.size
    ? catalogue.listings.filter((l) => !gone.has(l.slug))
    : catalogue.listings.slice();

  if (params.category) {
    rows = rows.filter((l) => l.category.slug === params.category
      || l.category.parent?.slug === params.category);
  }
  if (params.condition.length) {
    rows = rows.filter((l) => params.condition.includes(l.condition));
  }
  if (params.department.length) {
    rows = rows.filter((l) => params.department.includes(l.seller.department));
  }
  if (params.min !== undefined) rows = rows.filter((l) => l.priceInPaise >= params.min! * 100);
  if (params.max !== undefined) rows = rows.filter((l) => l.priceInPaise <= params.max! * 100);

  if (params.q) {
    const needle = params.q.toLowerCase();
    rows = rows.filter((l) => {
      const detail = catalogue.details[l.slug];
      return `${l.title} ${l.category.name} ${detail?.description ?? ""}`
        .toLowerCase().includes(needle);
    });
  }

  if (params.sort === "price-asc") rows.sort((a, b) => a.priceInPaise - b.priceInPaise);
  else if (params.sort === "price-desc") rows.sort((a, b) => b.priceInPaise - a.priceInPaise);
  else rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  const total = rows.length;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, params.page), pageCount);
  return {
    listings: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    total,
    page,
    pageCount,
  };
}
