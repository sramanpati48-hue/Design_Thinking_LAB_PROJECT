/**
 * Repoints every seeded listing at its product photograph.
 *
 * The mapping lives in src/lib/product-photo.ts and is driven by the listing
 * title. This script rewrites the image rows from titles already in the
 * database, so the catalogue imagery can change without re-seeding and losing
 * the orders, carts and reviews built against those listings.
 *
 *   npx tsx --conditions=react-server scripts/regenerate-images.ts
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { productPhoto, productPhotoFamily } from "../src/lib/product-photo";

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  const images = await db.productImage.findMany({
    where: { storageKey: { startsWith: "seed/" } },
    select: { id: true, storageKey: true, product: { select: { title: true } } },
  });

  const byFamily = new Map<string, number>();
  for (const image of images) {
    const key = image.storageKey.replace(/\.svg$/, "");
    const url = productPhoto(image.product.title, key);
    await db.productImage.update({
      where: { id: image.id },
      data: { url, storageKey: key, width: 800, height: 800 },
    });
    const family = productPhotoFamily(image.product.title);
    byFamily.set(family, (byFamily.get(family) ?? 0) + 1);
  }

  console.log(`Repointed ${images.length} images`);
  for (const [family, n] of [...byFamily].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${family.padEnd(14)} ${n}`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
