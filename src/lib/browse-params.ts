import { z } from "zod";
import type { Condition } from "@/generated/prisma/enums";

/* Pure URL handling — no database, no `server-only`, so the client
   components that build links can share exactly the same rules as the server
   that reads them. */

export const PAGE_SIZE = 24;

export const SORTS = {
  relevance: "Best match",
  newest: "Newest first",
  "price-asc": "Cheapest first",
  "price-desc": "Dearest first",
} as const;

export type Sort = keyof typeof SORTS;

export const CONDITIONS: Condition[] = ["NEW", "LIKE_NEW", "GOOD", "FAIR", "POOR"];

/**
 * Everything the browse page reads out of the URL. A search is a URL: it can
 * be bookmarked, shared and reloaded, and the page keeps no state of its own.
 *
 * Parsed, not trusted. A `catch` on every field means a hand-edited query
 * string falls back to the default instead of throwing a 500 at a student.
 */
const schema = z.object({
  q: z.string().trim().max(120).catch(""),
  category: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]{0,60}$/)
    .catch(""),
  condition: z
    .union([z.string(), z.array(z.string())])
    .transform((value) => (Array.isArray(value) ? value : [value]))
    .transform((values) => values.filter((v): v is Condition => CONDITIONS.includes(v as Condition)))
    .catch([]),
  department: z
    .union([z.string(), z.array(z.string())])
    .transform((value) => (Array.isArray(value) ? value : [value]))
    .transform((values) => values.filter((v) => /^[A-Za-z &]{1,30}$/.test(v)))
    .catch([]),
  min: z.coerce.number().int().min(0).max(1_000_000).optional().catch(undefined),
  max: z.coerce.number().int().min(0).max(1_000_000).optional().catch(undefined),
  sort: z.enum(["relevance", "newest", "price-asc", "price-desc"]).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(500).catch(1),
});

export type BrowseParams = Omit<z.infer<typeof schema>, "sort"> & { sort: Sort };

export function parseBrowseParams(
  raw: Record<string, string | string[] | undefined>,
): BrowseParams {
  const parsed = schema.parse({
    q: raw["q"] ?? "",
    category: raw["category"] ?? "",
    condition: raw["condition"] ?? [],
    department: raw["department"] ?? [],
    min: raw["min"],
    max: raw["max"],
    sort: raw["sort"],
    page: raw["page"] ?? 1,
  });

  /* Relevance only means something when there is something to be relevant to.
     With no query it is just "newest", so call it that. */
  let sort: Sort = parsed.sort ?? "newest";
  if (!parsed.q && sort === "relevance") sort = "newest";
  if (parsed.q && parsed.sort === undefined) sort = "relevance";

  /* A minimum above a maximum returns nothing and looks broken. Swap them. */
  let { min, max } = parsed;
  if (min !== undefined && max !== undefined && min > max) [min, max] = [max, min];

  return { ...parsed, sort, min, max };
}

/**
 * Rebuild the browse URL with some parameters changed. Any change other than
 * the page itself returns to page one — staying on page 7 of a filter you
 * just narrowed is how you land on an empty screen.
 */
export function browseHref(
  params: BrowseParams,
  overrides: Partial<BrowseParams> = {},
): string {
  const next = { ...params, ...overrides };
  const search = new URLSearchParams();

  if (next.q) search.set("q", next.q);
  if (next.category) search.set("category", next.category);
  for (const value of next.condition) search.append("condition", value);
  for (const value of next.department) search.append("department", value);
  if (next.min !== undefined) search.set("min", String(next.min));
  if (next.max !== undefined) search.set("max", String(next.max));

  const defaultSort: Sort = next.q ? "relevance" : "newest";
  if (next.sort !== defaultSort) search.set("sort", next.sort);

  const page = "page" in overrides ? next.page : 1;
  if (page > 1) search.set("page", String(page));

  const query = search.toString();
  return query ? `/browse?${query}` : "/browse";
}

/** True when anything other than the search term is narrowing the results. */
export function hasActiveFilters(params: BrowseParams): boolean {
  return (
    Boolean(params.category) ||
    params.condition.length > 0 ||
    params.department.length > 0 ||
    params.min !== undefined ||
    params.max !== undefined
  );
}
