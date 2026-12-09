import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "./db";
import { DEMO } from "./demo/mode";
import * as demo from "./demo/data";
import { demoStatuses } from "./demo/state";

/**
 * Everything a listing card needs, and nothing it does not. Shared so the
 * home page, browse and search all render identical cards from identical
 * data.
 */
export const listingCardSelect = {
  id: true,
  slug: true,
  title: true,
  priceInPaise: true,
  mrpInPaise: true,
  condition: true,
  status: true,
  pickupArea: true,
  createdAt: true,
  /* `parent` because accents belong to the eight top-level categories;
     products hang off their children. */
  category: { select: { name: true, slug: true, parent: { select: { slug: true } } } },
  seller: { select: { name: true, rollNumber: true, department: true } },
  images: {
    select: { url: true, width: true, height: true },
    orderBy: { position: "asc" },
    take: 1,
  },
} as const;

export type ListingCardData = Prisma.ProductGetPayload<{ select: typeof listingCardSelect }>;

export type CategoryStripItem = {
  name: string;
  slug: string;
  icon: string | null;
  count: number;
};

export type CategoryOption = {
  id: string;
  name: string;
  parentId: string | null;
  children: { id: string; name: string; parentId: string | null }[];
};

export type MarketplaceTotals = { listings: number; sellers: number; categories: number };

export async function getRecentListings(
  limit: number,
  skip = 0,
): Promise<ListingCardData[]> {
  if (DEMO) {
    const gone = new Set(Object.keys(await demoStatuses()));
    return demo.demoListings(gone).slice(skip, skip + limit);
  }
  return db.product.findMany({
    where: { status: "ACTIVE" },
    orderBy: { createdAt: "desc" },
    skip,
    take: limit,
    select: listingCardSelect,
  });
}

/**
 * Top-level categories with a live count of everything active beneath them,
 * children included. A category with nothing in it is still shown — an empty
 * shelf is information, and hiding it would make the row jump around as
 * students list and sell.
 */
export async function getCategoryStrip(): Promise<CategoryStripItem[]> {
  if (DEMO) return demo.catalogue.categoryStrip;
  const categories = await db.category.findMany({
    where: { parentId: null },
    orderBy: { position: "asc" },
    select: {
      name: true,
      slug: true,
      icon: true,
      children: { select: { id: true } },
      _count: { select: { products: { where: { status: "ACTIVE" } } } },
    },
  });

  const childCounts = await db.product.groupBy({
    by: ["categoryId"],
    where: { status: "ACTIVE" },
    _count: { _all: true },
  });
  const byCategory = new Map(childCounts.map((row) => [row.categoryId, row._count._all]));

  return categories.map((category) => ({
    name: category.name,
    slug: category.slug,
    icon: category.icon,
    count:
      category._count.products +
      category.children.reduce((sum, child) => sum + (byCategory.get(child.id) ?? 0), 0),
  }));
}

/** The counts the home page states in prose. Real numbers, not decoration. */
export async function getMarketplaceTotals(): Promise<MarketplaceTotals> {
  if (DEMO) return demo.catalogue.totals;
  const [listings, sellers, categories] = await Promise.all([
    db.product.count({ where: { status: "ACTIVE" } }),
    db.product
      .findMany({ where: { status: "ACTIVE" }, distinct: ["sellerId"], select: { sellerId: true } })
      .then((rows) => rows.length),
    db.category.count({ where: { parentId: null } }),
  ]);
  return { listings, sellers, categories };
}

/**
 * A single listing, with everything its page shows.
 *
 * The seller's phone number and UPI id are deliberately absent. They are
 * revealed on the order page once a pickup is agreed, never on a public
 * listing — see the pickup handshake in the plan. The hostel is omitted for
 * the same reason: a name, a block and a photograph is more than a stranger
 * needs before they have agreed to meet.
 */
const listingDetailSelect = {
      id: true,
      slug: true,
      title: true,
      description: true,
      priceInPaise: true,
      mrpInPaise: true,
      condition: true,
      status: true,
      quantity: true,
      pickupArea: true,
      viewCount: true,
      createdAt: true,
      category: {
        select: {
          name: true,
          slug: true,
          parent: { select: { name: true, slug: true } },
        },
      },
      seller: {
        select: {
          id: true,
          name: true,
          rollNumber: true,
          department: true,
          bio: true,
          ratingAvg: true,
          ratingCount: true,
          createdAt: true,
        },
      },
      images: {
        select: { url: true, width: true, height: true },
        orderBy: { position: "asc" },
      },
    } as const;

export type ListingDetail = Prisma.ProductGetPayload<{ select: typeof listingDetailSelect }>;

export async function getListingBySlug(slug: string): Promise<ListingDetail | null> {
  if (DEMO) {
    const detail = demo.demoDetail(slug);
    if (!detail) return null;
    /* The snapshot is shared and immutable, so the visitor's own reservation
       or pickup is layered on at read time rather than written into it. */
    const status = (await demoStatuses())[slug];
    return status ? { ...detail, status } : detail;
  }
  return db.product.findFirst({
    where: { slug, status: { in: ["ACTIVE", "RESERVED", "SOLD"] } },
    select: listingDetailSelect,
  });
}

/** Other things in the same category, for when this one is not quite right. */
export async function getRelatedListings(
  categorySlug: string,
  excludeId: string,
  limit = 4,
): Promise<ListingCardData[]> {
  if (DEMO) {
    const gone = new Set(Object.keys(await demoStatuses()));
    return demo.demoRelated(categorySlug, excludeId, limit, gone);
  }
  return db.product.findMany({
    where: {
      status: "ACTIVE",
      id: { not: excludeId },
      category: { OR: [{ slug: categorySlug }, { parent: { slug: categorySlug } }] },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: listingCardSelect,
  });
}

/**
 * Categories for the listing form, grouped the way they are shown: a parent
 * is selectable in its own right, because plenty of things ("Electric
 * Kettle") belong to a top-level category and no subcategory below it.
 */
export async function getCategoryOptions(): Promise<CategoryOption[]> {
  if (DEMO) return demo.catalogue.categoryOptions;
  const categories = await db.category.findMany({
    orderBy: [{ position: "asc" }, { name: "asc" }],
    select: { id: true, name: true, parentId: true },
  });

  const parents = categories.filter((category) => category.parentId === null);
  return parents.map((parent) => ({
    ...parent,
    children: categories.filter((category) => category.parentId === parent.id),
  }));
}


/** Everything a student has listed, newest first, whatever its state. */
const ownListingSelect = {
      id: true,
      slug: true,
      title: true,
      priceInPaise: true,
      status: true,
      createdAt: true,
      viewCount: true,
      category: { select: { name: true } },
      images: { select: { url: true }, orderBy: { position: "asc" }, take: 1 },
      _count: { select: { cartItems: true } },
    } as const;

export type OwnListing = Prisma.ProductGetPayload<{ select: typeof ownListingSelect }>;

export async function getOwnListings(sellerId: string): Promise<OwnListing[]> {
  if (DEMO) {
    if (sellerId !== demo.demoUser.id) return [];
    const statuses = await demoStatuses();
    return demo.catalogue.ownListings.map((l) =>
      statuses[l.slug] ? { ...l, status: statuses[l.slug]! } : l,
    );
  }
  return db.product.findMany({
    where: { sellerId },
    orderBy: [{ createdAt: "desc" }],
    select: ownListingSelect,
  });
}

