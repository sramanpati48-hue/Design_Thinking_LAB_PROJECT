/**
 * The reservation race.
 *
 * Two students, one calculator, both clicking "Place order" at the same
 * moment. Exactly one must get it; the other must be told cleanly, and must
 * not leave a half-written order behind.
 *
 * This calls the real `reserveCart` — the same function the Server Action
 * calls — so it exercises the actual `SELECT … FOR UPDATE` path rather than a
 * reimplementation of it.
 *
 *   npx tsx --conditions=react-server scripts/race-test.ts
 *
 * The `--conditions=react-server` flag matters: the `server-only` package
 * throws when imported outside a React Server Component, and that condition
 * is what resolves it to its harmless stub.
 */
import { db } from "../src/lib/db";
import { reserveCart } from "../src/lib/checkout";

function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  PASS" : "  FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) process.exitCode = 1;
}

async function main() {
  const product = await db.product.findFirst({
    where: { status: "ACTIVE" },
    select: { id: true, title: true, sellerId: true, priceInPaise: true },
  });
  if (!product) throw new Error("No ACTIVE product to contend over. Run `npm run db:seed`.");

  const buyers = await db.user.findMany({
    where: { id: { not: product.sellerId } },
    take: 2,
    select: { id: true, name: true },
  });
  if (buyers.length < 2) throw new Error("Need two buyers who are not the seller.");

  const [alice, bob] = buyers;

  console.log(`\nContending over: ${product.title}`);
  console.log(`  ${alice.name} and ${bob.name}, both at once\n`);

  // Both carts hold the same product. This is legal and expected.
  await db.cartItem.deleteMany({ where: { userId: { in: [alice.id, bob.id] } } });
  await db.cartItem.createMany({
    data: [
      { userId: alice.id, productId: product.id, quantity: 1 },
      { userId: bob.id, productId: product.id, quantity: 1 },
    ],
  });

  const [first, second] = await Promise.all([reserveCart(alice), reserveCart(bob)]);

  const placed = [first, second].filter((r) => r.kind === "placed");
  const refused = [first, second].filter((r) => r.kind === "unavailable");

  console.log(`  ${alice.name}: ${first.kind}`);
  console.log(`  ${bob.name}:   ${second.kind}\n`);

  check("exactly one checkout succeeded", placed.length === 1, `${placed.length} succeeded`);
  check(
    "the other was refused as unavailable",
    refused.length === 1,
    refused.length === 1 ? `"${refused[0].kind === "unavailable" ? refused[0].titles[0] : ""}"` : "",
  );

  const after = await db.product.findUniqueOrThrow({
    where: { id: product.id },
    select: { status: true, soldAt: true },
  });
  check("the product is RESERVED", after.status === "RESERVED", after.status);
  check("it is not marked sold yet", after.soldAt === null);

  const orderItems = await db.orderItem.count({ where: { productId: product.id } });
  check("exactly one order line exists for it", orderItems === 1, `${orderItems} found`);

  const subOrders = await db.subOrder.findMany({
    where: { items: { some: { productId: product.id } } },
    select: { id: true, status: true, pickupCodeHash: true, order: { select: { buyerId: true } } },
  });
  check("exactly one sub-order holds it", subOrders.length === 1);
  check(
    "the loser has no order at all",
    subOrders.length === 1 &&
      (await db.order.count({
        where: {
          buyerId: refused.length === 1 && first.kind === "unavailable" ? alice.id : bob.id,
          subOrders: { some: { items: { some: { productId: product.id } } } },
        },
      })) === 0,
  );
  check(
    "only a hash of the pickup code was stored",
    subOrders.length === 1 && /^[0-9a-f]{64}$/.test(subOrders[0].pickupCodeHash),
  );

  const winnerCart = await db.cartItem.count({
    where: { productId: product.id, userId: { in: [alice.id, bob.id] } },
  });
  check("the winner's cart was cleared, the loser's kept", winnerCart === 1, `${winnerCart} line(s)`);

  // Put everything back so the demo data stays as seeded.
  if (subOrders.length > 0) {
    const orderIds = await db.subOrder.findMany({
      where: { id: { in: subOrders.map((s) => s.id) } },
      select: { orderId: true },
    });
    await db.orderItem.deleteMany({ where: { subOrderId: { in: subOrders.map((s) => s.id) } } });
    await db.subOrder.deleteMany({ where: { id: { in: subOrders.map((s) => s.id) } } });
    await db.order.deleteMany({ where: { id: { in: orderIds.map((o) => o.orderId) } } });
  }
  await db.product.update({ where: { id: product.id }, data: { status: "ACTIVE" } });
  await db.cartItem.deleteMany({ where: { userId: { in: [alice.id, bob.id] } } });
  await db.notification.deleteMany({
    where: { type: "ORDER_PLACED", createdAt: { gte: new Date(Date.now() - 60_000) } },
  });

  console.log("\n  cleaned up — demo data restored\n");
  await db.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await db.$disconnect();
  process.exit(1);
});
