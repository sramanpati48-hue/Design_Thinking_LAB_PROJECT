import { DEMO } from "@/lib/demo/mode";
import * as demo from "@/lib/demo/data";
import { demoStatuses } from "@/lib/demo/state";
import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "./db";
import { PAGE_SIZE, type BrowseParams } from "./browse-params";
import { listingCardSelect, type ListingCardData } from "./queries";

export type SearchResult = {
  listings: ListingCardData[];
  total: number;
  page: number;
  pageCount: number;
};

export async function searchListings(params: BrowseParams): Promise<SearchResult> {
  if (DEMO) return demo.demoSearch(params, new Set(Object.keys(await demoStatuses())));
  const term = params.q;

  /* A category filter covers the category and everything under it — picking
     "Textbooks" should not hide the books filed under "Engineering". */
  let categoryIds: string[] = [];
  if (params.category) {
    const category = await db.category.findUnique({
      where: { slug: params.category },
      select: { id: true, children: { select: { id: true } } },
    });
    if (!category) return { listings: [], total: 0, page: 1, pageCount: 0 };
    categoryIds = [category.id, ...category.children.map((child) => child.id)];
  }

  const where: Prisma.Sql[] = [Prisma.sql`p.status = 'ACTIVE'`];
  if (categoryIds.length > 0) where.push(Prisma.sql`p."categoryId" = ANY(${categoryIds})`);
  if (params.condition.length > 0) {
    where.push(Prisma.sql`p.condition::text = ANY(${params.condition})`);
  }
  if (params.department.length > 0) {
    where.push(Prisma.sql`u.department = ANY(${params.department})`);
  }
  if (params.min !== undefined) where.push(Prisma.sql`p."priceInPaise" >= ${params.min * 100}`);
  if (params.max !== undefined) where.push(Prisma.sql`p."priceInPaise" <= ${params.max * 100}`);

  /* Two ways to match, deliberately.
     The tsvector handles real words and stemming ("calculators" finds
     "calculator"). Trigram word-similarity handles typing, which is what
     actually happens on a phone. They are OR'd, never AND'd.

     `<%` is word_similarity, not `%` (similarity). On a real row,
     similarity('Casio FX-991EX Scientific Calculator', 'calculater') is 0.21
     and falls under the 0.3 threshold, while word_similarity against the same
     title is 0.73. The whole-string operator simply cannot find a typo inside
     a long title. */
  const tsJoin = term
    ? Prisma.sql`CROSS JOIN LATERAL (SELECT websearch_to_tsquery('english', ${term}) AS tsq) q`
    : Prisma.empty;

  if (term) {
    where.push(Prisma.sql`(p."searchVector" @@ q.tsq OR ${term}::text <% p.title)`);
  }

  const orderBy = (() => {
    switch (params.sort) {
      case "price-asc":
        return Prisma.sql`p."priceInPaise" ASC, p."createdAt" DESC`;
      case "price-desc":
        return Prisma.sql`p."priceInPaise" DESC, p."createdAt" DESC`;
      case "newest":
        return Prisma.sql`p."createdAt" DESC`;
      default:
        /* Full-text hits first and ranked among themselves, then the typo
           rescues by how close they are. Mixing ts_rank and word_similarity
           into one number would let a 0.7 trigram score beat a 0.06 ts_rank
           on an exact match, which is backwards. */
        return Prisma.sql`
          (p."searchVector" @@ q.tsq) DESC,
          ts_rank(p."searchVector", q.tsq) DESC,
          word_similarity(${term}::text, p.title) DESC,
          p."createdAt" DESC`;
    }
  })();

  const take = PAGE_SIZE;
  const skip = (params.page - 1) * PAGE_SIZE;

  /* `count(*) OVER ()` gives the size of the whole filtered set alongside the
     page, so paging costs one query rather than two. */
  const rows = await db.$queryRaw<{ id: string; total: bigint }[]>`
    SELECT p.id, count(*) OVER () AS total
    FROM product p
    JOIN "user" u ON u.id = p."sellerId"
    ${tsJoin}
    WHERE ${Prisma.join(where, " AND ")}
    ORDER BY ${orderBy}
    LIMIT ${take} OFFSET ${skip}
  `;

  if (rows.length === 0) {
    return { listings: [], total: 0, page: params.page, pageCount: 0 };
  }

  const total = Number(rows[0]!.total);
  const ids = rows.map((row) => row.id);

  /* The ranking lives in SQL; the shape of a card lives in one place. Hydrate
     by id and restore the order the database chose. */
  const unordered = await db.product.findMany({
    where: { id: { in: ids } },
    select: listingCardSelect,
  });
  const byId = new Map(unordered.map((listing) => [listing.id, listing]));
  const listings = ids.map((id) => byId.get(id)).filter((l): l is ListingCardData => Boolean(l));

  return {
    listings,
    total,
    page: params.page,
    pageCount: Math.ceil(total / PAGE_SIZE),
  };
}

/** Departments that actually have something for sale, for the filter list. */
export async function getSellerDepartments(): Promise<string[]> {
  if (DEMO) return demo.catalogue.departments;
  const rows = await db.$queryRaw<{ department: string }[]>`
    SELECT DISTINCT u.department
    FROM "user" u
    JOIN product p ON p."sellerId" = u.id AND p.status = 'ACTIVE'
    ORDER BY u.department
  `;
  return rows.map((row) => row.department);
}

/** The cheapest and dearest active listing, in whole rupees, for the price filter. */
export async function getPriceBounds(): Promise<{ min: number; max: number }> {
  if (DEMO) return demo.catalogue.priceBounds;
  const result = await db.product.aggregate({
    where: { status: "ACTIVE" },
    _min: { priceInPaise: true },
    _max: { priceInPaise: true },
  });
  return {
    min: Math.floor((result._min.priceInPaise ?? 0) / 100),
    max: Math.ceil((result._max.priceInPaise ?? 0) / 100),
  };
}
