/**
 * Dumps the seeded catalogue to src/lib/demo/catalogue.json.
 *
 * The snapshot is produced by calling the real query functions rather than by
 * reading tables, so every shape in it is exactly what the pages already
 * expect. If a select changes, re-running this picks the change up; writing
 * the projections by hand would let them drift apart silently.
 *
 *   npx tsx --conditions=react-server scripts/snapshot-demo.ts
 */
import fs from "node:fs";
import path from "node:path";

import {
  getCategoryOptions, getCategoryStrip, getListingBySlug, getMarketplaceTotals,
  getOwnListings, getRecentListings,
} from "../src/lib/queries";
import { getPriceBounds, getSellerDepartments } from "../src/lib/search";
import { db } from "../src/lib/db";

async function main() {
  const listings = await getRecentListings(1000);

  /* The visitor of a demo build is always this student. Picked as the one
     with the most listings, so the seller dashboard has something in it. */
  const counts = new Map<string, number>();
  for (const l of listings) {
    const seller = await db.product.findUnique({
      where: { slug: l.slug }, select: { sellerId: true },
    });
    if (seller) counts.set(seller.sellerId, (counts.get(seller.sellerId) ?? 0) + 1);
  }
  const demoSellerId = [...counts].sort((a, b) => b[1] - a[1])[0]![0];
  const demoUser = await db.user.findUniqueOrThrow({
    where: { id: demoSellerId },
    select: {
      id: true, name: true, email: true, rollNumber: true, department: true,
      hostel: true, phone: true, upiId: true, role: true, image: true,
      emailVerified: true, createdAt: true, updatedAt: true,
    },
  });

  const details: Record<string, unknown> = {};
  for (const l of listings) details[l.slug] = await getListingBySlug(l.slug);

  const snapshot = {
    generatedAt: new Date().toISOString(),
    listings,
    details,
    categoryStrip: await getCategoryStrip(),
    categoryOptions: await getCategoryOptions(),
    totals: await getMarketplaceTotals(),
    departments: await getSellerDepartments(),
    priceBounds: await getPriceBounds(),
    demoUser,
    ownListings: await getOwnListings(demoSellerId),
    /* Which seller each listing belongs to, so the demo can tell "yours"
       from everyone else's without another table. */
    sellerOf: Object.fromEntries(
      await Promise.all(listings.map(async (l) => [
        l.slug,
        (await db.product.findUnique({ where: { slug: l.slug }, select: { sellerId: true } }))!.sellerId,
      ])),
    ),
  };

  const out = path.join(process.cwd(), "src", "lib", "demo", "catalogue.json");
  fs.writeFileSync(out, JSON.stringify(snapshot, null, 1));
  const kb = (fs.statSync(out).size / 1024).toFixed(0);
  console.log(`${listings.length} listings, ${Object.keys(details).length} detail pages, ${kb}KB`);
  console.log(`demo student: ${demoUser.name} (${demoUser.rollNumber}), ${snapshot.ownListings.length} listings`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => db.$disconnect());
