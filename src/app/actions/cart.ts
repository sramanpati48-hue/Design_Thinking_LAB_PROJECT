"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { DEMO } from "@/lib/demo/mode";
import { demoSellerOf, demoSlugForId, demoUser } from "@/lib/demo/data";
import { demoAddToCart, demoCart, demoRemoveFromCart, readState, writeState } from "@/lib/demo/state";

export type CartActionState = {
  status: "idle" | "added" | "error" | "signin";
  message: string;
};

const schema = z.object({ productId: z.string().min(1).max(40) });

/**
 * Add a listing to the cart.
 *
 * The cart is soft intent and takes no lock: two students may hold the same
 * calculator in their carts at once. Blocking here would let anyone freeze
 * another student's listing for free, and quantity on used goods is almost
 * always one. The lock belongs at checkout, inside a transaction, which is
 * where `SELECT … FOR UPDATE` goes.
 */
export async function addToCart(
  _previous: CartActionState,
  formData: FormData,
): Promise<CartActionState> {
  const parsed = schema.safeParse({ productId: formData.get("productId") });
  if (!parsed.success) {
    return { status: "error", message: "That listing could not be read. Reload and try again." };
  }

  const session = await getSession();
  if (!session) {
    return { status: "signin", message: "Sign in with your college email to use a cart." };
  }

  if (DEMO) {
    const slug = demoSlugForId(parsed.data.productId);
    if (!slug) return { status: "error", message: "This listing is no longer up." };
    if (demoSellerOf(slug) === demoUser.id) {
      return { status: "error", message: "This is your own listing." };
    }
    const outcome = await demoAddToCart(slug);
    revalidatePath("/", "layout");
    if (outcome === "gone") {
      return { status: "error", message: "Someone reserved this a few minutes ago." };
    }
    if (outcome === "full") {
      return { status: "error", message: "The demo cart holds twelve items." };
    }
    return { status: "added", message: outcome === "already" ? "Already in your cart." : "In your cart." };
  }

  /* Re-read the product server-side. Status and seller come from the
     database, never from the form. */
  const product = await db.product.findUnique({
    where: { id: parsed.data.productId },
    select: { id: true, status: true, sellerId: true },
  });

  if (!product || product.status === "REMOVED" || product.status === "DRAFT") {
    return { status: "error", message: "This listing is no longer up." };
  }
  if (product.status === "SOLD") {
    return { status: "error", message: "This one has already been handed over." };
  }
  if (product.status === "RESERVED") {
    return { status: "error", message: "Someone reserved this a few minutes ago." };
  }
  if (product.sellerId === session.user.id) {
    return { status: "error", message: "This is your own listing." };
  }

  await db.cartItem.upsert({
    where: { userId_productId: { userId: session.user.id, productId: product.id } },
    create: { userId: session.user.id, productId: product.id, quantity: 1 },
    update: {},
  });

  /* The header carries a cart count on every page. */
  revalidatePath("/", "layout");

  return { status: "added", message: "In your cart." };
}

/**
 * Remove one line from the cart.
 *
 * Scoped by `userId` in the `where` clause rather than fetched and then
 * checked. Fetch-then-check is how an IDOR gets written: the check is a line
 * someone can forget, while a scoped delete simply matches nothing.
 */
export async function removeFromCart(formData: FormData): Promise<void> {
  const session = await getSession();
  if (!session) return;

  const parsed = z.string().min(1).max(40).safeParse(formData.get("cartItemId"));
  if (!parsed.success) return;

  if (DEMO) {
    /* A demo cart line is identified by the listing's slug. */
    await demoRemoveFromCart(parsed.data);
    revalidatePath("/", "layout");
    return;
  }

  await db.cartItem.deleteMany({
    where: { id: parsed.data, userId: session.user.id },
  });

  revalidatePath("/", "layout");
}

/** Empty the cart. Used by the "remove everything unavailable" affordance. */
export async function removeUnavailable(): Promise<void> {
  const session = await getSession();
  if (!session) return;

  if (DEMO) {
    const cart = await demoCart();
    const keep = new Set(
      cart.lines.filter((line) => line.product.status === "ACTIVE").map((line) => line.id),
    );
    const state = await readState();
    state.cart = state.cart.filter((slug) => keep.has(slug));
    await writeState(state);
    revalidatePath("/", "layout");
    return;
  }

  await db.cartItem.deleteMany({
    where: {
      userId: session.user.id,
      product: { status: { not: "ACTIVE" } },
    },
  });

  revalidatePath("/", "layout");
}
