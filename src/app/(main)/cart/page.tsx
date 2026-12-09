import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { getSession } from "@/lib/session";
import { getCart } from "@/lib/orders";
import { formatRupees, rollPrefix } from "@/lib/format";
import { env } from "@/lib/env";
import { Thumb } from "@/components/listing/thumb";
import { RemoveLine } from "@/components/cart/remove-line";
import { PlaceOrder } from "@/components/cart/place-order";
import { removeUnavailable } from "@/app/actions/cart";

export const metadata: Metadata = {
  title: "Your cart",
  description: "Items you are about to arrange a pickup for.",
};

export default async function CartPage() {
  const session = await getSession();
  if (!session) redirect("/sign-in?next=%2Fcart");

  const cart = await getCart(session.user.id);

  if (cart.lines.length === 0) {
    return (
      <div className="px-4 py-16 sm:px-6">
        <h1 className="font-display text-title text-ink">Your cart is empty</h1>
        <p className="mt-2 max-w-prose text-ink-soft">
          Nothing reserved yet. When you add something, it stays available to other students until
          you place the order — that is the point at which it comes off the market.
        </p>
        <Link
          href="/browse"
          className="mt-5 inline-block pressable border border-rule-strong px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-paper-sunk"
        >
          Browse listings
        </Link>
      </div>
    );
  }

  return (
    <div>
      <header className="border-b border-rule px-4 py-5 sm:px-6">
        <h1 className="font-display text-title text-ink">Your cart</h1>
        <p className="mt-1 text-sm text-ink-soft">
          {cart.groups.length === 1
            ? "One seller to meet."
            : `${cart.groups.length} sellers to meet — each is a separate arrangement with its own pickup code.`}
        </p>
      </header>

      <div className="grid gap-0 lg:grid-cols-[1fr_20rem]">
        <div className="divide-y divide-rule lg:border-r lg:border-rule">
          {cart.groups.map((group) => {
            const subtotal = group.lines
              .filter((line) => line.product.status === "ACTIVE")
              .reduce((sum, line) => sum + line.product.priceInPaise * line.quantity, 0);

            return (
              <section key={group.seller.id}>
                <h2 className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 bg-paper-sunk px-4 py-2 sm:px-6">
                  <span className="text-sm font-medium text-ink">
                    Meeting {group.seller.name}
                  </span>
                  <span className="font-mono text-label text-ink-faint">
                    {rollPrefix(group.seller.rollNumber)} · {group.seller.department}
                  </span>
                </h2>

                <ul className="divide-y divide-rule">
                  {group.lines.map((line) => {
                    const gone = line.product.status !== "ACTIVE";
                    return (
                      <li
                        key={line.id}
                        className={`flex gap-3 px-4 py-3 sm:px-6 ${gone ? "bg-paper-sunk" : ""}`}
                      >
                        <Thumb
                          src={line.product.images[0]?.url}
                          alt=""
                          size="size-16"
                          className={gone ? "opacity-40 grayscale" : ""}
                        />

                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                            <Link
                              href={`/listing/${line.product.slug}`}
                              className="rounded-sm text-sm font-medium text-ink hover:underline"
                            >
                              {line.product.title}
                            </Link>
                            <span
                              className={`text-sm tabular-nums ${gone ? "text-ink-faint line-through" : "text-ink"}`}
                            >
                              {formatRupees(line.product.priceInPaise)}
                            </span>
                          </div>

                          {gone ? (
                            <p className="text-label text-alert">
                              Taken by someone else — remove it to place your order.
                            </p>
                          ) : (
                            <p className="text-label text-ink-faint">
                              Meet at {line.product.pickupArea ?? "a spot you agree"}
                            </p>
                          )}

                          <div className="mt-0.5 -ml-1.5">
                            <RemoveLine cartItemId={line.id} title={line.product.title} />
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <p className="flex justify-between px-4 py-2 text-label text-ink-soft sm:px-6">
                  <span>Subtotal for this meeting</span>
                  <span className="tabular-nums text-ink">{formatRupees(subtotal)}</span>
                </p>
              </section>
            );
          })}
        </div>

        <aside className="flex flex-col gap-4 px-4 py-5 sm:px-6">
          <div className="flex items-baseline justify-between border-b border-rule pb-3">
            <span className="text-sm text-ink-soft">
              {cart.availableCount} item{cart.availableCount === 1 ? "" : "s"}
            </span>
            <span className="font-display text-headline text-ink tabular-nums">
              {formatRupees(cart.total)}
            </span>
          </div>

          {cart.unavailableCount > 0 ? (
            <form action={removeUnavailable} className="border border-alert/40 bg-alert-wash p-3">
              <p className="text-sm text-alert">
                {cart.unavailableCount} item{cart.unavailableCount === 1 ? " is" : "s are"} no longer
                available.
              </p>
              <button
                type="submit"
                className="mt-2 w-full border border-alert/40 px-3 py-1.5 text-sm font-medium text-alert transition-colors hover:bg-alert/10"
              >
                Remove {cart.unavailableCount === 1 ? "it" : "them"}
              </button>
            </form>
          ) : null}

          <PlaceOrder disabled={cart.availableCount === 0 || cart.unavailableCount > 0} />

          <div className="border-t border-rule pt-3 text-label leading-relaxed text-ink-faint">
            <p>
              Placing the order holds these items for {env.RESERVATION_HOURS} hours and sends you a
              pickup code for each seller.
            </p>
            <p className="mt-2">
              You pay the seller directly when you meet, in cash or by UPI. CampusCart never holds
              your money and will never ask you to send it anywhere.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
