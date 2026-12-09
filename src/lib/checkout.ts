import "server-only";

import { db } from "./db";
import { env } from "./env";
import { expireStaleReservations } from "./orders";
import { generateOrderReference, generatePickupCode, hashPickupCode } from "./pickup";

type LockedProduct = {
  id: string;
  sellerId: string;
  title: string;
  priceInPaise: number;
  status: string;
  pickupArea: string | null;
};

/**
 * Checkout — the one place in CampusCart where correctness is genuinely hard.
 *
 * Used goods are quantity-one. Two students can hold the same calculator in
 * their carts all week; that is deliberate, because blocking at add-to-cart
 * would let anyone freeze another student's listing for free. The cart is
 * intent. This is the commitment, and it is the only place that takes a lock.
 *
 * Inside one transaction:
 *
 *   1. `SELECT … FOR UPDATE` every product in the cart, ordered by id.
 *   2. Re-read price, seller and status from those locked rows. The client
 *      sends nothing but "check out" — a price posted from a form is a price
 *      the buyer chose.
 *   3. Abort the whole transaction if any row is no longer ACTIVE, naming the
 *      item that went.
 *   4. Flip them to RESERVED, write the order, clear the cart.
 *
 * Two things are worth noticing about the lock.
 *
 * `ORDER BY id` is not cosmetic. Two overlapping carts — A and B both holding
 * products X and Y — that locked in cart order would each take one row and
 * then wait forever on the other. Postgres would detect it and shoot one
 * transaction, but a deadlock is a worse error than a clean "just sold".
 * Locking in a single global order means two transactions always contend on
 * the same row first, so one simply waits.
 *
 * READ COMMITTED is the right isolation level here, not SERIALIZABLE. Under
 * READ COMMITTED, `FOR UPDATE` blocks until the other transaction commits and
 * then re-reads the row as it now stands, so the loser sees `RESERVED` and
 * aborts on the status check. That is exactly the behaviour we want, with no
 * serialization failures to retry.
 */
export type ReserveOutcome =
  | { kind: "error"; message: string }
  | { kind: "unavailable"; titles: string[] }
  | {
      kind: "placed";
      reference: string;
      total: number;
      codes: { sellerId: string; code: string; subtotal: number; titles: string[] }[];
    };

export async function reserveCart(buyer: {
  id: string;
  name: string;
}): Promise<ReserveOutcome> {
  const buyerId = buyer.id;
  await expireStaleReservations(true);

  const expiresAt = new Date(Date.now() + env.RESERVATION_HOURS * 60 * 60 * 1000);

  return db.$transaction(async (tx) => {
    const cart = await tx.cartItem.findMany({
      where: { userId: buyerId },
      select: { productId: true, quantity: true },
    });
    if (cart.length === 0) {
      return { kind: "error" as const, message: "Your cart is empty." };
    }

    const productIds = [...new Set(cart.map((line) => line.productId))].sort();

    const locked = await tx.$queryRaw<LockedProduct[]>`
      SELECT id, "sellerId", title, "priceInPaise", status::text AS status, "pickupArea"
      FROM product
      WHERE id = ANY(${productIds})
      ORDER BY id
      FOR UPDATE
    `;

    const byId = new Map(locked.map((product) => [product.id, product]));

    /* A listing the seller hard-deleted between browsing and checkout. The
       row is gone, so there is nothing to reserve and nothing to charge. */
    const vanished = productIds.filter((id) => !byId.has(id));
    const taken = locked.filter((product) => product.status !== "ACTIVE");
    const own = locked.filter((product) => product.sellerId === buyerId);

    if (vanished.length > 0 || taken.length > 0 || own.length > 0) {
      return {
        kind: "unavailable" as const,
        titles: [
          ...taken.map((product) => product.title),
          ...own.map((product) => `${product.title} (your own listing)`),
          ...vanished.map(() => "an item that has been withdrawn"),
        ],
      };
    }

    await tx.product.updateMany({
      where: { id: { in: productIds } },
      data: { status: "RESERVED" },
    });

    /* One sub-order per seller: one seller is one meeting, one pickup code
       and one completion. A flat order could not express "the calculator
       arrived but the lab coat never did". */
    const bySeller = new Map<string, { productId: string; quantity: number }[]>();
    for (const line of cart) {
      const product = byId.get(line.productId)!;
      const group = bySeller.get(product.sellerId);
      if (group) group.push(line);
      else bySeller.set(product.sellerId, [line]);
    }

    const total = cart.reduce(
      (sum, line) => sum + byId.get(line.productId)!.priceInPaise * line.quantity,
      0,
    );

    const order = await tx.order.create({
      data: {
        reference: generateOrderReference(),
        totalInPaise: total,
        buyerId,
      },
      select: { id: true, reference: true },
    });

    const codes: { sellerId: string; code: string; subtotal: number; titles: string[] }[] = [];

    for (const [sellerId, lines] of bySeller) {
      const code = generatePickupCode();
      const subtotal = lines.reduce(
        (sum, line) => sum + byId.get(line.productId)!.priceInPaise * line.quantity,
        0,
      );

      await tx.subOrder.create({
        data: {
          orderId: order.id,
          sellerId,
          subtotalInPaise: subtotal,
          pickupCodeHash: hashPickupCode(code),
          pickupArea: byId.get(lines[0].productId)!.pickupArea,
          expiresAt,
          items: {
            create: lines.map((line) => {
              const product = byId.get(line.productId)!;
              return {
                productId: product.id,
                quantity: line.quantity,
                /* Snapshot. If the seller edits the listing tomorrow, this
                   order still says what was agreed today. */
                unitPriceInPaise: product.priceInPaise,
                titleSnapshot: product.title,
              };
            }),
          },
        },
      });

      codes.push({
        sellerId,
        code,
        subtotal,
        titles: lines.map((line) => byId.get(line.productId)!.title),
      });
    }

    await tx.cartItem.deleteMany({ where: { userId: buyerId } });

    await tx.notification.createMany({
      data: [...bySeller.keys()].map((sellerId) => ({
        userId: sellerId,
        type: "ORDER_PLACED" as const,
        title: "Someone wants your listing",
        body: `${buyer.name} has reserved an item from you. Order ${order.reference}.`,
        href: "/dashboard",
      })),
    });

    return { kind: "placed" as const, reference: order.reference, codes, total };
  });
}
