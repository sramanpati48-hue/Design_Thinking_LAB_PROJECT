/**
 * The reservation clock.
 *
 * Two things have to hold. A reservation close to its deadline warns both
 * parties exactly once, however often the job runs — the sweep is hourly and
 * the warning window is six hours wide, so a job that is not idempotent
 * sends six identical emails. And a reservation past its deadline expires,
 * returning its items to sale.
 *
 * This calls the real `warnExpiringReservations` and `expireStaleReservations`
 * that the cron route calls.
 *
 *   npx tsx --conditions=react-server scripts/expiry-test.ts
 */
import { db } from "../src/lib/db";
import {
  EXPIRY_WARNING_HOURS,
  expireStaleReservations,
  warnExpiringReservations,
} from "../src/lib/orders";
import { hashPickupCode } from "../src/lib/pickup";

function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  PASS" : "  FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) process.exitCode = 1;
}

const REFERENCE = "CC-EXPTST";

/**
 * Clear anything this test left behind. Called before as well as after: a
 * run that fails half way leaves an order whose reference is unique, and
 * the next run would then fail on the insert rather than on the thing it
 * was meant to check.
 */
async function reset() {
  const stale = await db.order.findMany({
    where: { reference: REFERENCE },
    select: { id: true, subOrders: { select: { id: true, items: { select: { productId: true } } } } },
  });
  const subOrderIds = stale.flatMap((o) => o.subOrders.map((s) => s.id));
  const productIds = stale.flatMap((o) => o.subOrders.flatMap((s) => s.items.map((i) => i.productId)));

  await db.notification.deleteMany({ where: { body: { contains: REFERENCE } } });
  await db.orderItem.deleteMany({ where: { subOrderId: { in: subOrderIds } } });
  await db.subOrder.deleteMany({ where: { id: { in: subOrderIds } } });
  await db.order.deleteMany({ where: { reference: REFERENCE } });
  if (productIds.length > 0) {
    await db.product.updateMany({
      where: { id: { in: productIds }, status: "RESERVED" },
      data: { status: "ACTIVE" },
    });
  }
}

async function main() {
  await reset();

  const product = await db.product.findFirst({
    where: { status: "ACTIVE" },
    select: { id: true, title: true, sellerId: true, priceInPaise: true },
  });
  if (!product) throw new Error("No ACTIVE product. Run `npm run db:seed`.");

  const buyer = await db.user.findFirst({
    where: { id: { not: product.sellerId } },
    select: { id: true, name: true },
  });
  if (!buyer) throw new Error("Need a buyer who is not the seller.");

  console.log(`\nReservation clock: ${product.title}`);
  console.log(`  seller holds it for ${buyer.name}\n`);

  /* Due in half the warning window: inside the warning band, not yet past
     the deadline. */
  const dueSoon = new Date(Date.now() + (EXPIRY_WARNING_HOURS / 2) * 3_600_000);

  const order = await db.order.create({
    data: {
      reference: REFERENCE,
      buyerId: buyer.id,
      totalInPaise: product.priceInPaise,
      subOrders: {
        create: {
          sellerId: product.sellerId,
          subtotalInPaise: product.priceInPaise,
          pickupCodeHash: hashPickupCode("000000"),
          expiresAt: dueSoon,
          items: {
            create: {
              productId: product.id,
              unitPriceInPaise: product.priceInPaise,
              titleSnapshot: product.title,
            },
          },
        },
      },
    },
    select: { id: true, subOrders: { select: { id: true } } },
  });
  const subOrderId = order.subOrders[0].id;
  await db.product.update({ where: { id: product.id }, data: { status: "RESERVED" } });

  const countWarnings = () =>
    db.notification.count({
      where: { type: "RESERVATION_EXPIRING", body: { contains: REFERENCE } },
    });

  // ── Warning ────────────────────────────────────────────────────────────
  const firstRun = await warnExpiringReservations();
  check("a reservation inside the window is warned", firstRun === 1, `${firstRun} warned`);
  check("both parties hear about it", (await countWarnings()) === 2, "buyer and seller");

  const secondRun = await warnExpiringReservations();
  check("running the job again warns nobody", secondRun === 0, `${secondRun} warned`);
  check("and sends no second notification", (await countWarnings()) === 2);

  const stamped = await db.subOrder.findUniqueOrThrow({
    where: { id: subOrderId },
    select: { expiryNoticeAt: true, status: true },
  });
  check("the notice is stamped on the sub-order", stamped.expiryNoticeAt !== null);
  check("warning alone does not change the status", stamped.status === "PENDING", stamped.status);

  // ── Expiry ─────────────────────────────────────────────────────────────
  await db.subOrder.update({
    where: { id: subOrderId },
    data: { expiresAt: new Date(Date.now() - 60_000) },
  });

  const expired = await expireStaleReservations(true);
  check("a reservation past its deadline expires", expired >= 1, `${expired} expired`);

  const after = await db.subOrder.findUniqueOrThrow({
    where: { id: subOrderId },
    select: { status: true },
  });
  check("the sub-order is EXPIRED", after.status === "EXPIRED", after.status);

  const item = await db.product.findUniqueOrThrow({
    where: { id: product.id },
    select: { status: true, soldAt: true },
  });
  check("the item is back on sale", item.status === "ACTIVE", item.status);
  check("and was never marked sold", item.soldAt === null);

  const expiredNotices = await db.notification.count({
    where: { type: "RESERVATION_EXPIRED", body: { contains: REFERENCE } },
  });
  check("both parties are told it lapsed", expiredNotices === 2, `${expiredNotices} sent`);

  // ── Restore ────────────────────────────────────────────────────────────
  await reset();
  await db.product.update({ where: { id: product.id }, data: { status: "ACTIVE" } });

  console.log("\n  cleaned up — demo data restored\n");
  await db.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await db.$disconnect();
  process.exit(1);
});
