import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "./db";
import { DEMO } from "./demo/mode";
import * as demoState from "./demo/state";

/**
 * Reservations lapse. When they do the items must return to sale, or a
 * student who never turned up quietly takes a listing off the market for
 * good.
 *
 * TIME COMPARISONS USE THE APPLICATION CLOCK, NEVER SQL `now()`.
 *
 * Prisma maps `DateTime` to `timestamp without time zone`, and writes a JS
 * Date into it as UTC wall-clock. SQL `now()` resolves in the *session*
 * timezone. On a machine set to Asia/Kolkata those are five and a half
 * hours apart, so `"expiresAt" < now()` declared live reservations dead
 * five and a half hours early. It passed unnoticed because a UTC server —
 * which is what CI and Vercel give you — has an offset of zero.
 *
 * Binding the instant from JS removes the dependency on the server's
 * timezone entirely. Any new query here must do the same.
 *
 * There is no cron in development, so this runs opportunistically on the read
 * paths where staleness would actually show: the cart, the two order lists,
 * and the start of checkout. A deployment adds a scheduled call as well —
 * this is correctness, not a substitute for it.
 *
 * Throttled per server instance so a burst of requests does not each run the
 * same sweep. The partial index `sub_order_live_reservations_idx` makes the
 * query cheap regardless.
 */
let lastSweep = 0;
const SWEEP_INTERVAL_MS = 30_000;

/** How long before expiry the "nearly up" warning goes out. */
export const EXPIRY_WARNING_HOURS = 6;

/**
 * Warn both parties that a reservation is nearly up.
 *
 * Run from the scheduled sweep, not from page reads: a warning is a push,
 * and pushing on someone else's page view means the email goes out when a
 * stranger happens to load the cart rather than when the clock says so.
 *
 * `expiryNoticeAt` is what stops this repeating. The job runs hourly and the
 * window is six hours wide, so without a stamp every buyer would get six
 * identical warnings. Stamping inside the same transaction as the insert
 * means a crash between the two cannot produce a second one either.
 */
export async function warnExpiringReservations(): Promise<number> {
  if (DEMO) return 0;
  const now = new Date();
  const cutoff = new Date(now.getTime() + EXPIRY_WARNING_HOURS * 3_600_000);

  return db.$transaction(async (tx) => {
    const soon = await tx.$queryRaw<
      { id: string; orderId: string; sellerId: string }[]
    >`
      UPDATE sub_order
      SET "expiryNoticeAt" = ${now}
      WHERE status IN ('PENDING', 'CONFIRMED', 'READY')
        AND "expiryNoticeAt" IS NULL
        AND "expiresAt" > ${now}
        AND "expiresAt" < ${cutoff}
      RETURNING id, "orderId", "sellerId"
    `;
    if (soon.length === 0) return 0;

    const orders = await tx.order.findMany({
      where: { id: { in: soon.map((row) => row.orderId) } },
      select: { id: true, reference: true, buyerId: true },
    });
    const byOrder = new Map(orders.map((order) => [order.id, order]));

    await tx.notification.createMany({
      data: soon.flatMap((row) => {
        const order = byOrder.get(row.orderId);
        if (!order) return [];
        return [
          {
            userId: order.buyerId,
            type: "RESERVATION_EXPIRING" as const,
            title: "Your reservation is nearly up",
            body: `${order.reference} expires in under ${EXPIRY_WARNING_HOURS} hours. Meet the seller, or it goes back up for sale.`,
            href: "/orders",
          },
          {
            userId: row.sellerId,
            type: "RESERVATION_EXPIRING" as const,
            title: "A reservation is nearly up",
            body: `The hold on ${order.reference} expires in under ${EXPIRY_WARNING_HOURS} hours. Your items return to sale after that.`,
            href: "/dashboard",
          },
        ];
      }),
    });

    return soon.length;
  });
}

export async function expireStaleReservations(force = false): Promise<number> {
  if (DEMO) return 0;
  const startedAt = Date.now();
  if (!force && startedAt - lastSweep < SWEEP_INTERVAL_MS) return 0;
  lastSweep = startedAt;

  const now = new Date();

  return db.$transaction(async (tx) => {
    const expired = await tx.$queryRaw<{ id: string; orderId: string; sellerId: string }[]>`
      UPDATE sub_order
      SET status = 'EXPIRED'
      WHERE status IN ('PENDING', 'CONFIRMED', 'READY')
        AND "expiresAt" < ${now}
      RETURNING id, "orderId", "sellerId"
    `;
    if (expired.length === 0) return 0;

    const ids = expired.map((row) => row.id);

    /* Return the items to sale — but only if no *other* live reservation
       still holds them. Quantity-one goods make that almost impossible, and
       "almost" is not a guarantee worth writing a bug around. */
    await tx.$executeRaw`
      UPDATE product p
      SET status = 'ACTIVE'
      WHERE p.status = 'RESERVED'
        AND p.id IN (SELECT oi."productId" FROM order_item oi WHERE oi."subOrderId" = ANY(${ids}))
        AND NOT EXISTS (
          SELECT 1
          FROM order_item oi2
          JOIN sub_order so2 ON so2.id = oi2."subOrderId"
          WHERE oi2."productId" = p.id
            AND so2.status IN ('PENDING', 'CONFIRMED', 'READY')
        )
    `;

    const orders = await tx.order.findMany({
      where: { id: { in: expired.map((row) => row.orderId) } },
      select: { id: true, reference: true, buyerId: true },
    });
    const byOrder = new Map(orders.map((order) => [order.id, order]));

    await tx.notification.createMany({
      data: expired.flatMap((row) => {
        const order = byOrder.get(row.orderId);
        if (!order) return [];
        return [
          {
            userId: order.buyerId,
            type: "RESERVATION_EXPIRED" as const,
            title: "A reservation ran out",
            body: `Nobody completed the pickup for ${order.reference}, so the items are back up for sale.`,
            href: "/orders",
          },
          {
            userId: row.sellerId,
            type: "RESERVATION_EXPIRED" as const,
            title: "A reservation ran out",
            body: `The buyer for ${order.reference} did not collect. Your items are listed again.`,
            href: "/dashboard",
          },
        ];
      }),
    });

    return expired.length;
  });
}

export const cartLineSelect = {
  id: true,
  quantity: true,
  product: {
    select: {
      id: true,
      slug: true,
      title: true,
      priceInPaise: true,
      status: true,
      pickupArea: true,
      images: { select: { url: true }, orderBy: { position: "asc" }, take: 1 },
      seller: { select: { id: true, name: true, rollNumber: true, department: true } },
    },
  },
} as const;

/**
 * The cart, grouped the way it will be ordered: one group per seller, because
 * one group per seller is one meeting, one pickup code and one sub-order.
 * Showing a flat list and then splitting it at checkout would surprise
 * someone who thought they were making a single arrangement.
 */
export type CartLine = Prisma.CartItemGetPayload<{ select: typeof cartLineSelect }>;
export type CartGroup = { seller: CartLine["product"]["seller"]; lines: CartLine[] };
export type CartView = {
  lines: CartLine[];
  groups: CartGroup[];
  total: number;
  availableCount: number;
  unavailableCount: number;
};

export async function getCart(userId: string): Promise<CartView> {
  if (DEMO) return demoState.demoCart();

  await expireStaleReservations();

  const lines = await db.cartItem.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: cartLineSelect,
  });

  const groups = new Map<string, CartGroup>();
  for (const line of lines) {
    const existing = groups.get(line.product.seller.id);
    if (existing) existing.lines.push(line);
    else groups.set(line.product.seller.id, { seller: line.product.seller, lines: [line] });
  }

  const available = lines.filter((line) => line.product.status === "ACTIVE");
  const total = available.reduce(
    (sum, line) => sum + line.product.priceInPaise * line.quantity,
    0,
  );

  return {
    lines,
    groups: [...groups.values()],
    total,
    availableCount: available.length,
    unavailableCount: lines.length - available.length,
  };
}


const subOrderSelect = {
  id: true,
  status: true,
  subtotalInPaise: true,
  pickupArea: true,
  expiresAt: true,
  completedAt: true,
  cancelledAt: true,
  cancelReason: true,
  items: {
    select: {
      id: true,
      quantity: true,
      unitPriceInPaise: true,
      titleSnapshot: true,
      product: {
        select: { slug: true, images: { select: { url: true }, orderBy: { position: "asc" }, take: 1 } },
      },
    },
  },
} as const;

const buyerOrderSelect = {
      id: true,
      reference: true,
      totalInPaise: true,
      placedAt: true,
      subOrders: {
        select: {
          ...subOrderSelect,
          /* The seller's phone and UPI id appear here and nowhere else. They
             are released only once an order exists — never on a listing. */
          seller: {
            select: {
              id: true,
              name: true,
              rollNumber: true,
              department: true,
              phone: true,
              upiId: true,
            },
          },
        },
      },
    } as const;

export type BuyerOrder = Prisma.OrderGetPayload<{ select: typeof buyerOrderSelect }>;

/** The buyer's orders, newest first. */
export async function getBuyerOrders(userId: string): Promise<BuyerOrder[]> {
  if (DEMO) return demoState.demoBuyerOrders();

  await expireStaleReservations();

  return db.order.findMany({
    where: { buyerId: userId },
    orderBy: { placedAt: "desc" },
    select: buyerOrderSelect,
  });
}


/** What a seller owes somebody: their sub-orders, live ones first. */
const sellerSubOrderSelect = {
      ...subOrderSelect,
      order: {
        select: {
          reference: true,
          placedAt: true,
          buyer: {
            select: { id: true, name: true, rollNumber: true, department: true, phone: true },
          },
        },
      },
    } as const;

export type SellerSubOrder = Prisma.SubOrderGetPayload<{ select: typeof sellerSubOrderSelect }>;

export async function getSellerSubOrders(
  sellerId: string,
): Promise<{ live: SellerSubOrder[]; settled: SellerSubOrder[] }> {
  if (DEMO) return demoState.demoSellerSubOrders();

  await expireStaleReservations();

  const subOrders = await db.subOrder.findMany({
    where: { sellerId },
    orderBy: [{ status: "asc" }, { expiresAt: "asc" }],
    select: sellerSubOrderSelect,
  });

  const live = new Set(["PENDING", "CONFIRMED", "READY"]);
  return {
    live: subOrders.filter((subOrder) => live.has(subOrder.status)),
    settled: subOrders.filter((subOrder) => !live.has(subOrder.status)),
  };
}

