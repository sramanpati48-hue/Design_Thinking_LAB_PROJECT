import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { getSession } from "@/lib/session";
import { getSellerSubOrders } from "@/lib/orders";
import { db } from "@/lib/db";
import { DEMO } from "@/lib/demo/mode";
import { catalogue } from "@/lib/demo/data";
import { formatRupees, rollPrefix, timeUntil } from "@/lib/format";
import { Thumb } from "@/components/listing/thumb";
import { StatusPill } from "@/components/orders/status-pill";
import { PickupCheck } from "@/components/orders/pickup-check";
import { cancelSubOrder } from "@/app/actions/seller";

export const metadata: Metadata = {
  title: "Seller dashboard",
  description: "People waiting to collect from you.",
};

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/sign-in?next=%2Fdashboard");

  /* The tiles count the student's own listings by status. In a demo build
     those listings are in the snapshot, so they are counted there rather
     than grouped in SQL. */
  const [{ live, settled }, counts] = await Promise.all([
    getSellerSubOrders(session.user.id),
    DEMO
      ? Promise.resolve(
          Object.entries(
            catalogue.ownListings.reduce<Record<string, number>>((acc, listing) => {
              acc[listing.status] = (acc[listing.status] ?? 0) + 1;
              return acc;
            }, {}),
          ).map(([status, _count]) => ({ status, _count })),
        )
      : db.product.groupBy({
          by: ["status"],
          where: { sellerId: session.user.id },
          _count: true,
        }),
  ]);

  const countOf = (status: string) =>
    counts.find((row) => row.status === status)?._count ?? 0;

  return (
    <div>
      <header className="border-b border-rule px-4 py-5 sm:px-6">
        <h1 className="font-display text-title text-ink">Selling</h1>
        <p className="mt-1 text-sm text-ink-soft">
          When you meet a buyer, type the code they read out. That completes the sale.
        </p>
        {DEMO ? (
          <p className="mt-2 max-w-prose text-sm text-marigold-deep">
            In this demo you are the only student, so you see the seller&rsquo;s side of your own
            orders and play both parts. In the real build a seller sees only what was bought from
            them.
          </p>
        ) : null}
      </header>

      <dl className="grid grid-cols-2 gap-px border-b border-rule bg-rule sm:grid-cols-4">
        {[
          ["Waiting to collect", live.length],
          ["Listed", countOf("ACTIVE")],
          ["Reserved", countOf("RESERVED")],
          ["Sold", countOf("SOLD")],
        ].map(([label, value]) => (
          <div key={label as string} className="cell bg-paper-raised">
            <dt className="cell-label">{label}</dt>
            <dd className="font-display text-headline text-ink tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <section>
        <h2 className="sr-only">Pickups waiting</h2>

        {live.length === 0 ? (
          <p className="px-4 py-12 text-ink-soft sm:px-6">
            Nobody is waiting on you.{" "}
            <Link href="/browse" className="rounded-sm text-ink underline">
              See what else is up
            </Link>
            .
          </p>
        ) : (
          <ul className="divide-y divide-rule">
            {live.map((subOrder) => (
              <li key={subOrder.id} className="px-4 py-4 sm:px-6">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                  <div>
                    <p className="text-sm font-medium text-ink">{subOrder.order.buyer.name}</p>
                    <p className="font-mono text-label text-ink-faint">
                      {rollPrefix(subOrder.order.buyer.rollNumber)} ·{" "}
                      {subOrder.order.buyer.department} · {subOrder.order.reference}
                    </p>
                  </div>
                  <StatusPill status={subOrder.status} />
                </div>

                <ul className="mt-3 flex flex-col gap-2">
                  {subOrder.items.map((item) => (
                    <li key={item.id} className="flex items-center gap-3">
                      <Thumb src={item.product.images[0]?.url} alt="" />
                      <span className="min-w-0 flex-1 text-sm text-ink">{item.titleSnapshot}</span>
                      <span className="text-sm tabular-nums text-ink-soft">
                        {formatRupees(item.unitPriceInPaise * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-3 grid gap-px overflow-hidden rounded-[var(--radius)] border border-rule bg-rule sm:grid-cols-3">
                  <div className="cell bg-paper-raised">
                    <span className="cell-label">You collect</span>
                    <span className="text-sm font-medium text-ink tabular-nums">
                      {formatRupees(subOrder.subtotalInPaise)}
                    </span>
                  </div>
                  <div className="cell bg-paper-raised">
                    <span className="cell-label">Meet at</span>
                    <span className="text-sm text-ink">{subOrder.pickupArea ?? "Agree a spot"}</span>
                  </div>
                  <div className="cell bg-paper-raised">
                    <span className="cell-label">Reservation ends</span>
                    <span className="text-sm text-ink">{timeUntil(subOrder.expiresAt)}</span>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
                  <PickupCheck subOrderId={subOrder.id} />
                  <form action={cancelSubOrder}>
                    <input type="hidden" name="subOrderId" value={subOrder.id} />
                    <button
                      type="submit"
                      aria-label={`Call it off — order ${subOrder.order.reference} from ${subOrder.order.buyer.name}`}
                      className="rounded-sm px-2 py-2 text-sm text-ink-faint transition-colors hover:text-alert"
                    >
                      Call it off
                    </button>
                  </form>
                </div>

                <p className="mt-2 text-label text-ink-faint">
                  Take the money yourself, in cash or by UPI, before you type the code. The code is
                  the buyer&rsquo;s confirmation that you handed the item over — not a receipt for
                  payment.
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {settled.length > 0 ? (
        <section className="border-t border-rule">
          <h2 className="bg-paper-sunk px-4 py-2 text-sm font-medium text-ink sm:px-6">Earlier</h2>
          <ul className="divide-y divide-rule">
            {settled.slice(0, 20).map((subOrder) => (
              <li
                key={subOrder.id}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-2.5 sm:px-6"
              >
                <span className="text-sm text-ink-soft">
                  {subOrder.items.map((item) => item.titleSnapshot).join(", ")}
                </span>
                <span className="flex items-center gap-3">
                  <span className="text-sm tabular-nums text-ink-soft">
                    {formatRupees(subOrder.subtotalInPaise)}
                  </span>
                  <StatusPill status={subOrder.status} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
