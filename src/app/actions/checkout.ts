"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { env } from "@/lib/env";
import { formatRupees } from "@/lib/format";
import { sendMail } from "@/lib/mail";
import { reserveCart } from "@/lib/checkout";
import { consume, retryMessage } from "@/lib/rate-limit";
import { getSession } from "@/lib/session";
import type { CheckoutState } from "@/lib/action-state";
import { DEMO } from "@/lib/demo/mode";
import { demoCheckout } from "@/lib/demo/state";

/**
 * The action is deliberately thin. Everything that decides whether the order
 * can happen lives in `reserveCart`, so the race can be tested by calling it
 * twice at once rather than by trying to drive two browsers.
 */
export async function checkoutAction(
  _previous: CheckoutState,
  _formData: FormData,
): Promise<CheckoutState> {
  const session = await getSession();
  if (!session) return { status: "signin" };

  if (DEMO) {
    /* No transaction and no locks, because there is no table to lock. The
       cookie is this visitor's alone, so the race the real checkout guards
       against cannot arise between two of them. */
    const outcome = await demoCheckout();
    if (!outcome.ok) return { status: "error", message: outcome.reason };
    revalidatePath("/", "layout");
    redirect(`/orders?placed=${outcome.reference}`);
  }

  /* Checkout takes `FOR UPDATE` locks on every product in the cart, so a
     failed attempt is not free — it blocks other buyers for the length of
     the transaction. Metered whether it succeeds or not, for that reason. */
  const quota = await consume("checkout", session.user.id);
  if (!quota.ok) {
    return { status: "error", message: retryMessage(quota.retryAfterSeconds) };
  }

  const outcome = await reserveCart({ id: session.user.id, name: session.user.name });

  if (outcome.kind === "error") {
    return { status: "error", message: outcome.message };
  }

  if (outcome.kind === "unavailable") {
    return {
      status: "error",
      message:
        outcome.titles.length === 1
          ? "One item was taken while you were deciding. Nothing was reserved."
          : "Some items were taken while you were deciding. Nothing was reserved.",
      unavailable: outcome.titles,
    };
  }

  /* The plaintext codes exist only here. Only their HMAC went to the
     database, so this mail is the buyer's lasting copy — the order page can
     issue a fresh code later, but it can never show this one again. Sent
     after the transaction commits: a mail server that is slow or down must
     not hold a row lock, and must not roll back a completed order. */
  await sendMail({
    to: session.user.email,
    subject: `Your pickup codes for ${outcome.reference}`,
    text: [
      `Order ${outcome.reference} — ${formatRupees(outcome.total)} in total.`,
      "",
      outcome.codes.length === 1
        ? "Read this code out to the seller when you meet. They type it in, and that completes the order."
        : "You are meeting more than one seller. Each has their own code — read out the right one.",
      "",
      ...outcome.codes.flatMap((entry) => [
        `  ${entry.titles.join(", ")}`,
        `  ${formatRupees(entry.subtotal)} — code ${entry.code}`,
        "",
      ]),
      "Pay the seller directly, in cash or by UPI. CampusCart never holds your money,",
      "so never send anything to anyone claiming to be CampusCart.",
      "",
      `These reservations expire in ${env.RESERVATION_HOURS} hours.`,
      "",
      "— CampusCart",
    ].join("\n"),
  });

  revalidatePath("/", "layout");

  /* Straight to the order, where the pickup arrangements live. Redirecting
     rather than rendering a receipt in place means a refresh cannot re-post
     the checkout. */
  redirect(`/orders?placed=${outcome.reference}`);
}
