/**
 * Redraws every seeded listing image in place.
 *
 * The drawings live in src/lib/placeholder.ts and are picked by matching the
 * listing title. This script rewrites the files on disk from the titles and
 * categories already in the database, so the demo imagery can be changed
 * without re-seeding and losing the orders, carts and reviews that have been
 * created against those listings.
 *
 *   npx tsx --conditions=react-server scripts/regenerate-images.ts
 */
import fs from "node:fs";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { placeholderSvg } from "../src/lib/placeholder";

/* Prisma 7 needs an explicit driver adapter — the bundled engine is gone. */
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "seed");

async function main() {
  const images = await db.productImage.findMany({
    where: { storageKey: { startsWith: "seed/" } },
    select: {
      storageKey: true,
      product: {
        select: { title: true, category: { select: { slug: true, parent: { select: { slug: true } } } } },
      },
    },
  });

  let written = 0;
  const byCategory = new Map<string, number>();

  for (const image of images) {
    const file = image.storageKey.replace(/^seed\//, "");
    const category = image.product.category;
    /* Products hang off child categories; the accent belongs to the parent. */
    const top = category.parent?.slug ?? category.slug;
    fs.writeFileSync(
      path.join(UPLOAD_DIR, file),
      placeholderSvg(image.product.title, image.storageKey, top),
    );
    written += 1;
    byCategory.set(top, (byCategory.get(top) ?? 0) + 1);
  }

  console.log(`Redrew ${written} images`);
  for (const [slug, n] of [...byCategory].sort()) console.log(`  ${slug.padEnd(26)} ${n}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
