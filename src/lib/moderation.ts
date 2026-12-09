import "server-only";

import { db } from "./db";

/**
 * Reads for the moderation queue.
 *
 * Grouped by listing rather than listed flat. Three students reporting the
 * same listing is one decision for an admin to make, and a flat list would
 * present it as three — which is how a queue teaches someone to click
 * through without reading.
 */
export async function getOpenReports() {
  const reports = await db.report.findMany({
    where: { status: "OPEN" },
    orderBy: { createdAt: "asc" },
    take: 200,
    select: {
      id: true,
      reason: true,
      detail: true,
      createdAt: true,
      reporter: { select: { name: true, rollNumber: true } },
      product: {
        select: {
          id: true,
          slug: true,
          title: true,
          status: true,
          priceInPaise: true,
          seller: { select: { name: true, rollNumber: true } },
          images: { take: 1, orderBy: { position: "asc" }, select: { url: true, blurDataUrl: true } },
        },
      },
    },
  });

  const byProduct = new Map<string, { product: (typeof reports)[number]["product"]; reports: typeof reports }>();
  for (const report of reports) {
    const existing = byProduct.get(report.product.id);
    if (existing) existing.reports.push(report);
    else byProduct.set(report.product.id, { product: report.product, reports: [report] });
  }
  return [...byProduct.values()];
}

export async function getModerationCounts() {
  const [open, actioned, dismissed] = await Promise.all([
    db.report.count({ where: { status: "OPEN" } }),
    db.report.count({ where: { status: "ACTIONED" } }),
    db.report.count({ where: { status: "DISMISSED" } }),
  ]);
  return { open, actioned, dismissed };
}

export async function getAuditTrail() {
  return db.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true,
      action: true,
      entity: true,
      entityId: true,
      meta: true,
      createdAt: true,
      actor: { select: { name: true, rollNumber: true } },
    },
  });
}

/** Listings an admin removed, so a mistaken takedown can be undone. */
export async function getRemovedListings() {
  return db.product.findMany({
    where: { status: "REMOVED" },
    orderBy: { updatedAt: "desc" },
    take: 50,
    select: {
      id: true,
      title: true,
      slug: true,
      updatedAt: true,
      seller: { select: { name: true } },
    },
  });
}
