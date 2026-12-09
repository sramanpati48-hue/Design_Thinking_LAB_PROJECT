import "server-only";

import { cookies } from "next/headers";

import { generateOrderReference, generatePickupCode } from "@/lib/pickup";
import type { BuyerOrder, CartLine, SellerSubOrder } from "@/lib/orders";

import { catalogue, demoSellerOf, demoUser } from "./data";

/**
 * Per-visitor state for a demo build, held in the visitor's own cookie.
 *
 * With no database there is nowhere else to put a cart. A cookie is a better
 * fit than browser storage because the pages are server-rendered: a Server
 * Component can read it while rendering, and a Server Action can write it,
 * so the real cart, checkout and pickup screens keep working unchanged
 * rather than being rebuilt as client components.
 *
 * Only what cannot be derived is stored — slugs, a reference, a code, a
 * status. Everything shown on screen is projected from the committed
 * catalogue, which keeps the cookie far below the 4KB limit.
 *
 * Note the pickup code is stored in the clear here. The real implementation
 * stores only an HMAC and shows the plaintext to the buyer once; that is the
 * right design and it needs a server-side record to compare against, which
 * a demo with no database does not have.
 */
const COOKIE = "campuscart_demo";
const MAX_CART = 12;

type DemoSub = {
  id: string;
  sellerId: string;
  slugs: string[];
  code: string;
  status: "PENDING" | "CONFIRMED" | "READY" | "COMPLETED" | "CANCELLED" | "EXPIRED";
  expiresAt: string;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
};

type DemoOrder = { id: string; reference: string; placedAt: string; subs: DemoSub[] };
export type DemoState = { cart: string[]; orders: DemoOrder[] };

const EMPTY: DemoState = { cart: [], orders: [] };

export async function readState(): Promise<DemoState> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return EMPTY;
  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as DemoState;
    return {
      cart: Array.isArray(parsed.cart) ? parsed.cart.slice(0, MAX_CART) : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
    };
  } catch {
    /* A malformed cookie is a visitor's problem to not have; start over
       rather than failing the page. */
    return EMPTY;
  }
}

export async function writeState(state: DemoState): Promise<void> {
  const value = Buffer.from(JSON.stringify(state), "utf8").toString("base64url");
  (await cookies()).set(COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

/* ── Cart ─────────────────────────────────────────────────────────────── */

/** Slugs already spoken for by a live order, so they cannot be bought twice. */
/**
 * How the visitor's own orders have changed the catalogue: a slug they have
 * on hold reads RESERVED, one they have collected reads SOLD. Cancelled and
 * expired sub-orders release their slugs, which is the whole point of an
 * expiry.
 *
 * The snapshot itself is immutable and shared by every visitor, so this
 * overlay is what makes the catalogue appear to change as they use it.
 */
export async function demoStatuses(): Promise<Record<string, "RESERVED" | "SOLD">> {
  const state = await readState();
  const out: Record<string, "RESERVED" | "SOLD"> = {};
  for (const order of state.orders) {
    for (const sub of order.subs) {
      const status =
        sub.status === "COMPLETED"
          ? "SOLD"
          : sub.status === "PENDING" || sub.status === "CONFIRMED" || sub.status === "READY"
            ? "RESERVED"
            : null;
      if (status) for (const slug of sub.slugs) out[slug] = status;
    }
  }
  return out;
}

function reserved(state: DemoState): Set<string> {
  const out = new Set<string>();
  for (const order of state.orders) {
    for (const sub of order.subs) {
      if (
        sub.status === "PENDING" ||
        sub.status === "CONFIRMED" ||
        sub.status === "READY" ||
        sub.status === "COMPLETED"
      ) {
        for (const slug of sub.slugs) out.add(slug);
      }
    }
  }
  return out;
}

export async function demoAddToCart(slug: string): Promise<"added" | "already" | "full" | "gone"> {
  const state = await readState();
  if (!catalogue.details[slug]) return "gone";
  if (reserved(state).has(slug)) return "gone";
  if (state.cart.includes(slug)) return "already";
  if (state.cart.length >= MAX_CART) return "full";
  state.cart.push(slug);
  await writeState(state);
  return "added";
}

export async function demoRemoveFromCart(slug: string): Promise<void> {
  const state = await readState();
  state.cart = state.cart.filter((s) => s !== slug);
  await writeState(state);
}

function cartLine(slug: string, taken: Set<string>): CartLine | null {
  const detail = catalogue.details[slug];
  if (!detail) return null;
  return {
    id: slug,
    quantity: 1,
    product: {
      id: detail.id,
      slug: detail.slug,
      title: detail.title,
      priceInPaise: detail.priceInPaise,
      status: taken.has(slug) ? "RESERVED" : "ACTIVE",
      pickupArea: detail.pickupArea,
      images: detail.images.slice(0, 1).map((i) => ({ url: i.url })),
      seller: {
        id: detail.seller.id,
        name: detail.seller.name,
        rollNumber: detail.seller.rollNumber,
        department: detail.seller.department,
      },
    },
  } as CartLine;
}

export async function demoCart() {
  const state = await readState();
  const taken = reserved(state);
  const lines = state.cart.map((s) => cartLine(s, taken)).filter((l): l is CartLine => l !== null);

  const groups = new Map<string, { seller: CartLine["product"]["seller"]; lines: CartLine[] }>();
  for (const line of lines) {
    const existing = groups.get(line.product.seller.id);
    if (existing) existing.lines.push(line);
    else groups.set(line.product.seller.id, { seller: line.product.seller, lines: [line] });
  }

  const available = lines.filter((l) => l.product.status === "ACTIVE");
  return {
    lines,
    groups: [...groups.values()],
    total: available.reduce((sum, l) => sum + l.product.priceInPaise * l.quantity, 0),
    availableCount: available.length,
    unavailableCount: lines.length - available.length,
  };
}

/* ── Checkout ─────────────────────────────────────────────────────────── */

const RESERVATION_MS = 48 * 60 * 60 * 1000;

export async function demoCheckout(): Promise<
  { ok: true; reference: string } | { ok: false; reason: string }
> {
  const state = await readState();
  const taken = reserved(state);
  const live = state.cart.filter((s) => catalogue.details[s] && !taken.has(s));
  if (live.length === 0) return { ok: false, reason: "Nothing in the cart is still available." };

  const bySeller = new Map<string, string[]>();
  for (const slug of live) {
    const sellerId = demoSellerOf(slug);
    bySeller.set(sellerId, [...(bySeller.get(sellerId) ?? []), slug]);
  }

  const order: DemoOrder = {
    id: `demo-${Date.now()}`,
    reference: generateOrderReference(),
    placedAt: new Date().toISOString(),
    subs: [...bySeller].map(([sellerId, slugs], i) => ({
      id: `demo-${Date.now()}-${i}`,
      sellerId,
      slugs,
      code: generatePickupCode(),
      status: "PENDING" as const,
      expiresAt: new Date(Date.now() + RESERVATION_MS).toISOString(),
      completedAt: null,
      cancelledAt: null,
      cancelReason: null,
    })),
  };

  state.orders.unshift(order);
  state.cart = state.cart.filter((s) => !live.includes(s));
  await writeState(state);
  return { ok: true, reference: order.reference };
}

export async function demoCompletePickup(subId: string, code: string): Promise<boolean> {
  const state = await readState();
  const sub = state.orders.flatMap((o) => o.subs).find((s) => s.id === subId);
  if (!sub || sub.status === "COMPLETED" || sub.status === "CANCELLED") return false;
  if (code.replace(/[^0-9]/g, "") !== sub.code) return false;
  sub.status = "COMPLETED";
  sub.completedAt = new Date().toISOString();
  await writeState(state);
  return true;
}

export async function demoCancel(subId: string, reason: string): Promise<void> {
  const state = await readState();
  const sub = state.orders.flatMap((o) => o.subs).find((s) => s.id === subId);
  if (!sub || sub.status === "COMPLETED") return;
  sub.status = "CANCELLED";
  sub.cancelledAt = new Date().toISOString();
  sub.cancelReason = reason || null;
  await writeState(state);
}

/* ── Projections ──────────────────────────────────────────────────────── */

function items(sub: DemoSub) {
  return sub.slugs.map((slug, i) => {
    const d = catalogue.details[slug]!;
    return {
      id: `${sub.id}-${i}`,
      quantity: 1,
      unitPriceInPaise: d.priceInPaise,
      titleSnapshot: d.title,
      product: { slug: d.slug, images: d.images.slice(0, 1).map((img) => ({ url: img.url })) },
    };
  });
}

const subtotal = (sub: DemoSub) =>
  sub.slugs.reduce((n, s) => n + (catalogue.details[s]?.priceInPaise ?? 0), 0);

export async function demoBuyerOrders(): Promise<BuyerOrder[]> {
  const state = await readState();
  return state.orders.map((order) => ({
    id: order.id,
    reference: order.reference,
    totalInPaise: order.subs.reduce((n, s) => n + subtotal(s), 0),
    placedAt: new Date(order.placedAt),
    subOrders: order.subs.map((sub) => {
      const seller = catalogue.details[sub.slugs[0]!]!.seller;
      return {
        id: sub.id,
        status: sub.status,
        subtotalInPaise: subtotal(sub),
        pickupArea: catalogue.details[sub.slugs[0]!]!.pickupArea,
        expiresAt: new Date(sub.expiresAt),
        completedAt: sub.completedAt ? new Date(sub.completedAt) : null,
        cancelledAt: sub.cancelledAt ? new Date(sub.cancelledAt) : null,
        cancelReason: sub.cancelReason,
        items: items(sub),
        seller: {
          id: seller.id,
          name: seller.name,
          rollNumber: seller.rollNumber,
          department: seller.department,
          /* Released only once an order exists, exactly as live. These are
             the seeded student's details, not a real person's. */
          phone: "+91 98765 43210",
          upiId: `${seller.rollNumber.toLowerCase()}@upi`,
        },
      };
    }),
  })) as unknown as BuyerOrder[];
}

/** Sub-orders where the demo student is the seller. */
export async function demoSellerSubOrders() {
  const state = await readState();
  /* In the real application this filters to `sellerId === user.id`: you see
     only the orders placed with you. A demo build has one visitor and no
     second student to buy from them, so filtering that way would leave this
     page permanently empty and put the pickup-code handshake — the whole
     point of the order lifecycle — out of reach. Here the visitor sees the
     seller's side of their own orders instead, and plays both parts. The
     page says so. */
  const rows = state.orders.flatMap((order) =>
    order.subs
      .map((sub) => ({
        id: sub.id,
        status: sub.status,
        subtotalInPaise: subtotal(sub),
        pickupArea: catalogue.details[sub.slugs[0]!]!.pickupArea,
        expiresAt: new Date(sub.expiresAt),
        completedAt: sub.completedAt ? new Date(sub.completedAt) : null,
        cancelledAt: sub.cancelledAt ? new Date(sub.cancelledAt) : null,
        cancelReason: sub.cancelReason,
        items: items(sub),
        order: {
          reference: order.reference,
          placedAt: new Date(order.placedAt),
          buyer: {
            id: demoUser.id,
            name: demoUser.name,
            rollNumber: demoUser.rollNumber,
            department: demoUser.department,
            phone: demoUser.phone,
          },
        },
      })),
  ) as unknown as SellerSubOrder[];

  const live = new Set(["PENDING", "CONFIRMED", "READY"]);
  return {
    live: rows.filter((r) => live.has(r.status)),
    settled: rows.filter((r) => !live.has(r.status)),
  };
}

/** The pickup code to show the buyer. Plaintext only exists here in demo mode. */
export async function demoPickupCode(subId: string): Promise<string | null> {
  const state = await readState();
  return state.orders.flatMap((o) => o.subs).find((s) => s.id === subId)?.code ?? null;
}

/**
 * Every live sub-order's plaintext pickup code, keyed by sub-order id.
 *
 * Only a demo build can do this. The real schema stores an HMAC of the code
 * and nothing else, so there is no query there that could return this map.
 */
export async function demoPickupCodes(): Promise<Record<string, string>> {
  const state = await readState();
  const out: Record<string, string> = {};
  for (const order of state.orders) {
    for (const sub of order.subs) {
      if (sub.status === "PENDING" || sub.status === "CONFIRMED" || sub.status === "READY") {
        out[sub.id] = sub.code;
      }
    }
  }
  return out;
}

/**
 * Put the catalogue back as it was shipped.
 *
 * A demonstration is walked through more than once, and the second viewer
 * should not find the first one's purchases already sold. The state is one
 * httpOnly cookie, so clearing it is the whole reset — and only the server
 * can do it, which is why this exists rather than a line of client script.
 */
export async function demoReset(): Promise<void> {
  (await cookies()).delete(COOKIE);
}
