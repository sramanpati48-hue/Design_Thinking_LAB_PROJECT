"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { db } from "@/lib/db";
import { consume } from "@/lib/rate-limit";
import { DEMO } from "@/lib/demo/mode";
import { demoCancel, demoCompletePickup } from "@/lib/demo/state";
import { getSession } from "@/lib/session";
import {
  generatePickupCode,
  hashPickupCode,
  normalisePickupCode,
  verifyPickupCode,
} from "@/lib/pickup";
import { sendMail } from "@/lib/mail";
import type { PickupState } from "@/lib/action-state";

const idSchema = z.string().min(1).max(40);

/**
 * The seller types in the code the buyer reads out, and that completes the
 * order. This is the handshake that stands in for a payment gateway: with no
 * money passing through CampusCart, nothing in the system can observe that a
 * payment cleared, so the proof of a real meeting is that the buyer could
 * tell the seller something only the buyer was given.
 */
export async function completePickup(
  _previous: PickupState,
  formData: FormData,
): Promise<PickupState> {
  const session = await getSession();
  if (!session) return { status: "error", message: "Sign in again.", subOrderId: null };

  const id = idSchema.safeParse(formData.get("subOrderId"));
  const rawCode = z.string().max(32).safeParse(formData.get("code"));
  if (!id.success || !rawCode.success) {
    return { status: "error", message: "That form could not be read.", subOrderId: null };
  }

  const code = normalisePickupCode(rawCode.data);
  const fail = (message: string): PickupState => ({
    status: "error",
    message,
    subOrderId: id.data,
  });

  if (code.length !== 6) return fail("A pickup code is six digits.");

  if (DEMO) {
    const ok = await demoCompletePickup(id.data, code);
    if (!ok) return fail("That code does not match this order.");
    revalidatePath("/", "layout");
    return { status: "done", message: "Handed over. The listing is marked sold.", subOrderId: id.data };
  }

  /* Scoped to this seller in the query. A sub-order belonging to somebody
     else simply does not exist as far as this statement is concerned. */
  const subOrder = await db.subOrder.findFirst({
    where: { id: id.data, sellerId: session.user.id },
    select: {
      id: true,
      status: true,
      pickupCodeHash: true,
      expiresAt: true,
      order: { select: { reference: true, buyerId: true } },
      items: { select: { productId: true } },
    },
  });

  if (!subOrder) return fail("That order is not yours.");
  if (subOrder.status === "COMPLETED") return fail("This one is already done.");
  if (subOrder.status === "CANCELLED") return fail("This order was cancelled.");
  if (subOrder.status === "EXPIRED") return fail("This reservation ran out. The items are back on sale.");
  if (subOrder.expiresAt < new Date()) return fail("This reservation has run out. Ask the buyer to order again.");

  if (!verifyPickupCode(code, subOrder.pickupCodeHash)) {
    return fail("That code does not match. Ask the buyer to read it again.");
  }

  const completedAt = new Date();

  await db.$transaction(async (tx) => {
    /* Guarded by status in the `where`, so two taps on the button cannot
       complete the same order twice. */
    const updated = await tx.subOrder.updateMany({
      where: { id: subOrder.id, sellerId: session.user.id, status: { in: ["PENDING", "CONFIRMED", "READY"] } },
      data: { status: "COMPLETED", completedAt },
    });
    if (updated.count === 0) return;

    /* `product_sold_has_timestamp` is a biconditional: SOLD and soldAt move
       together or the write is rejected. */
    await tx.product.updateMany({
      where: { id: { in: subOrder.items.map((item) => item.productId) } },
      data: { status: "SOLD", soldAt: completedAt },
    });

    await tx.notification.create({
      data: {
        userId: subOrder.order.buyerId,
        type: "ORDER_COMPLETED",
        title: "Pickup confirmed",
        body: `${subOrder.order.reference} is complete. You can rate the seller now.`,
        href: "/orders",
      },
    });
  });

  revalidatePath("/", "layout");
  return { status: "done", message: "Done — marked as collected.", subOrderId: subOrder.id };
}

/**
 * Either side can call off a meeting before it happens. The items go straight
 * back on sale rather than waiting out the reservation window — an item
 * nobody is coming for should not sit dark for two days.
 */
export async function cancelSubOrder(formData: FormData): Promise<void> {
  const session = await getSession();
  if (!session) return;

  const id = idSchema.safeParse(formData.get("subOrderId"));
  const reason = z.string().max(200).optional().safeParse(formData.get("reason") ?? undefined);
  if (!id.success) return;

  if (DEMO) {
    await demoCancel(id.data, reason.success ? (reason.data ?? "") : "");
    revalidatePath("/", "layout");
    return;
  }

  const userId = session.user.id;

  await db.$transaction(async (tx) => {
    const subOrder = await tx.subOrder.findFirst({
      where: {
        id: id.data,
        status: { in: ["PENDING", "CONFIRMED", "READY"] },
        /* Buyer or seller, nobody else. */
        OR: [{ sellerId: userId }, { order: { buyerId: userId } }],
      },
      select: {
        id: true,
        sellerId: true,
        order: { select: { reference: true, buyerId: true } },
        items: { select: { productId: true } },
      },
    });
    if (!subOrder) return;

    await tx.subOrder.update({
      where: { id: subOrder.id },
      data: {
        status: "CANCELLED",
        cancelledAt: new Date(),
        cancelledBy: userId,
        cancelReason: reason.success ? (reason.data || null) : null,
      },
    });

    await tx.product.updateMany({
      where: { id: { in: subOrder.items.map((item) => item.productId) }, status: "RESERVED" },
      data: { status: "ACTIVE" },
    });

    const otherParty = userId === subOrder.sellerId ? subOrder.order.buyerId : subOrder.sellerId;
    await tx.notification.create({
      data: {
        userId: otherParty,
        type: "ORDER_CANCELLED",
        title: "A meeting was called off",
        body: `${subOrder.order.reference} was cancelled. The items are listed again.`,
        href: userId === subOrder.sellerId ? "/orders" : "/dashboard",
      },
    });
  });

  revalidatePath("/", "layout");
}

/**
 * Re-issue a buyer's pickup code.
 *
 * Only the HMAC is stored, so the original code cannot be looked up and shown
 * again — which is the point of storing it that way. Instead this mints a new
 * one and mails it, which invalidates the old one. A buyer who has lost the
 * email is not locked out, and a code read over someone's shoulder can be
 * revoked.
 */
export async function resendPickupCode(formData: FormData): Promise<void> {
  if (DEMO) return;

  const session = await getSession();
  /* This one sends an email on every call. Unmetered, it is a way to use
     our mail credits to flood a buyer's inbox. */
  if (session && !(await consume("resendCode", session.user.id)).ok) return;
  if (!session) return;

  const id = idSchema.safeParse(formData.get("subOrderId"));
  if (!id.success) return;

  const subOrder = await db.subOrder.findFirst({
    where: {
      id: id.data,
      order: { buyerId: session.user.id },
      status: { in: ["PENDING", "CONFIRMED", "READY"] },
    },
    select: {
      id: true,
      order: { select: { reference: true } },
      items: { select: { titleSnapshot: true } },
    },
  });
  if (!subOrder) return;

  const code = generatePickupCode();
  await db.subOrder.update({
    where: { id: subOrder.id },
    data: { pickupCodeHash: hashPickupCode(code) },
  });

  await sendMail({
    to: session.user.email,
    subject: `New pickup code for ${subOrder.order.reference}`,
    text: [
      `Here is a fresh pickup code for ${subOrder.order.reference}:`,
      "",
      `    ${code}`,
      "",
      `It covers: ${subOrder.items.map((item) => item.titleSnapshot).join(", ")}.`,
      "",
      "Any code you were sent earlier for this order no longer works.",
      "",
      "— CampusCart",
    ].join("\n"),
  });

  revalidatePath("/orders");
}
