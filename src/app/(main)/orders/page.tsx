import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Mail, Phone } from "lucide-react";

import { getSession } from "@/lib/session";
import { getBuyerOrders } from "@/lib/orders";
import { formatRupees, rollPrefix, timeUntil, upiLink } from "@/lib/format";
import { Thumb } from "@/components/listing/thumb";
import { StatusPill, LIVE_STATUSES } from "@/components/orders/status-pill";
import { cancelSubOrder, resendPickupCode } from "@/app/actions/seller";
import { DEMO } from "@/lib/demo/mode";
import { demoPickupCodes } from "@/lib/demo/state";

export const metadata: Metadata = {
  title: "Your orders",
  description: "Pickups you have arranged.",
};

export default async function OrdersPage(props: PageProps<"/orders">) {
  const session = await getSession();
  if (!session) redirect("/sign-in?next=%2Forders");

  /* The real build mails the plaintext code and keeps only its HMAC, so no
     page can ever show it again. A demo build has no mailbox, so the codes
     are shown here instead — the one place the demo is deliberately weaker
     than the real thing. */
  const [{ placed }, orders, demoCodes] = await Promise.all([
    props.searchParams,
    getBuyerOrders(session.user.id),
    DEMO ? demoPickupCodes() : Promise.resolve(null),
  ]);

  return (
    <div>
      <header className="border-b border-rule px-4 py-5 sm:px-6">
        <h1 className="font-display text-title text-ink">Your orders</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Meet the seller, pay them directly, then read out your pickup code.
        </p>
      </header>

      {typeof placed === "string" ? (
        <div className="flex items-start gap-2.5 border-b border-rule bg-marigold-wash px-4 py-3 sm:px-6">
          <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-marigold-deep" />
          <div className="text-sm text-ink">
            <p className="font-medium">Order {placed} is placed.</p>
            <p className="mt-0.5 text-ink-soft">
              {DEMO
                ? "Your pickup code is shown against each seller below. The real build mails it and keeps only a one-way hash, so this page could not show it to you again."
                : "Your pickup code is in your college inbox. We only keep a one-way hash of it here, so this page cannot show it to you again — but you can have a new one sent."}
            </p>
          </div>
        </div>
      ) : null}

      {orders.length === 0 ? (
        <div className="px-4 py-16 sm:px-6">
          <p className="text-ink-soft">
            No orders yet.{" "}
            <Link href="/browse" className="rounded-sm text-ink underline">
              Find something
            </Link>
            .
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-rule">
          {orders.map((order) => (
            <li key={order.id}>
              <h2 className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 bg-paper-sunk px-4 py-2 sm:px-6">
                <span className="font-mono text-sm font-medium text-ink">{order.reference}</span>
                <span className="text-label text-ink-faint">
                  {order.placedAt.toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}{" "}
                  · {formatRupees(order.totalInPaise)}
                </span>
              </h2>

              <div className="divide-y divide-rule">
                {order.subOrders.map((subOrder) => {
                  const live = LIVE_STATUSES.includes(subOrder.status);
                  return (
                    <section key={subOrder.id} className="px-4 py-4 sm:px-6">
                      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                        <div>
                          <p className="text-sm font-medium text-ink">{subOrder.seller.name}</p>
                          <p className="font-mono text-label text-ink-faint">
                            {rollPrefix(subOrder.seller.rollNumber)} · {subOrder.seller.department}
                          </p>
                        </div>
                        <StatusPill status={subOrder.status} />
                      </div>

                      <ul className="mt-3 flex flex-col gap-2">
                        {subOrder.items.map((item) => (
                          <li key={item.id} className="flex items-center gap-3">
                            <Thumb src={item.product.images[0]?.url} alt="" />
                            <Link
                              href={`/listing/${item.product.slug}`}
                              className="min-w-0 flex-1 rounded-sm text-sm text-ink hover:underline"
                            >
                              {item.titleSnapshot}
                            </Link>
                            <span className="text-sm tabular-nums text-ink-soft">
                              {formatRupees(item.unitPriceInPaise * item.quantity)}
                            </span>
                          </li>
                        ))}
                      </ul>

                      {live ? (
                        <div className="mt-4 grid gap-px overflow-hidden rounded-[var(--radius)] border border-rule bg-rule sm:grid-cols-3">
                          <div className="cell bg-paper-raised">
                            <span className="cell-label">Pay</span>
                            <span className="text-sm font-medium text-ink tabular-nums">
                              {formatRupees(subOrder.subtotalInPaise)}
                            </span>
                          </div>
                          <div className="cell bg-paper-raised">
                            <span className="cell-label">Meet at</span>
                            <span className="text-sm text-ink">
                              {subOrder.pickupArea ?? "Agree a spot"}
                            </span>
                          </div>
                          <div className="cell bg-paper-raised">
                            <span className="cell-label">Reservation ends</span>
                            <span className="text-sm text-ink">{timeUntil(subOrder.expiresAt)}</span>
                          </div>
                        </div>
                      ) : null}

                      {live ? (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {subOrder.seller.upiId ? (
                            <a
                              href={upiLink({
                                vpa: subOrder.seller.upiId,
                                payeeName: subOrder.seller.name,
                                amountInPaise: subOrder.subtotalInPaise,
                                reference: order.reference,
                              })}
                              className="border border-marigold bg-marigold-wash px-3 py-1.5 text-sm font-medium text-marigold-deep transition-colors hover:bg-marigold/15"
                            >
                              Pay {formatRupees(subOrder.subtotalInPaise)} by UPI
                            </a>
                          ) : null}

                          {subOrder.seller.phone ? (
                            <a
                              href={`tel:${subOrder.seller.phone}`}
                              className="flex items-center gap-1.5 pressable border border-rule-strong px-3 py-1.5 text-sm text-ink transition-colors hover:bg-paper-sunk"
                            >
                              <Phone aria-hidden className="size-3.5" />
                              {subOrder.seller.phone}
                            </a>
                          ) : null}

                          {DEMO ? (
                            demoCodes?.[subOrder.id] ? (
                              <p className="flex items-center gap-1.5 border border-dashed border-marigold px-3 py-1.5 text-sm text-ink">
                                <span className="text-ink-soft">Pickup code</span>
                                <span className="font-mono text-base font-medium tabular-nums tracking-[0.2em]">
                                  {demoCodes[subOrder.id]}
                                </span>
                              </p>
                            ) : null
                          ) : (
                            <form action={resendPickupCode}>
                              <input type="hidden" name="subOrderId" value={subOrder.id} />
                              <button
                                type="submit"
                                aria-label={`Email me a new code — order ${order.reference} from ${subOrder.seller.name}`}
                                className="flex items-center gap-1.5 pressable border border-rule-strong px-3 py-1.5 text-sm text-ink transition-colors hover:bg-paper-sunk"
                              >
                                <Mail aria-hidden className="size-3.5" />
                                Email me a new code
                              </button>
                            </form>
                          )}

                          <form action={cancelSubOrder}>
                            <input type="hidden" name="subOrderId" value={subOrder.id} />
                            <button
                              type="submit"
                              aria-label={`Call it off — order ${order.reference} from ${subOrder.seller.name}`}
                              className="rounded-sm px-2 py-1.5 text-sm text-ink-faint transition-colors hover:text-alert"
                            >
                              Call it off
                            </button>
                          </form>
                        </div>
                      ) : null}

                      {live ? (
                        <p className="mt-2.5 text-label text-ink-faint">
                          Cash is equally fine. Pay the seller yourself — CampusCart never holds the
                          money, so nobody from CampusCart will ever ask you to send it to them.
                        </p>
                      ) : null}
                    </section>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
