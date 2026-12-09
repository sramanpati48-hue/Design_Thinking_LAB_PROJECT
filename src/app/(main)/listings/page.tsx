import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";

import { getSession } from "@/lib/session";
import { getOwnListings } from "@/lib/queries";
import { formatRupees, listedAgo } from "@/lib/format";
import { Thumb } from "@/components/listing/thumb";
import type { ProductStatus } from "@/generated/prisma/enums";
import { relistListing, withdrawListing } from "@/app/actions/listing";

/**
 * The seller's own view of a listing's state.
 *
 * Not `StatusChip` — that one is absolutely positioned to sit over a
 * photograph, and it deliberately says nothing for ACTIVE. Here every state
 * needs a word, including the two a buyer never sees.
 */
const STATUS_WORD: Record<ProductStatus, { label: string; className: string }> = {
  ACTIVE: { label: "Up", className: "text-ink-soft" },
  DRAFT: { label: "Draft", className: "text-ink-faint" },
  RESERVED: { label: "Reserved", className: "text-stamp" },
  SOLD: { label: "Sold", className: "text-ink-faint" },
  REMOVED: { label: "Taken down", className: "text-ink-faint" },
};

export const metadata: Metadata = {
  title: "Your listings",
  description: "Everything you have put up.",
};

export default async function ListingsPage() {
  const session = await getSession();
  if (!session) redirect("/sign-in?next=%2Flistings");

  const listings = await getOwnListings(session.user.id);

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-rule px-4 py-5 sm:px-6">
        <div>
          <h1 className="font-display text-title text-ink">Your listings</h1>
          <p className="mt-1 text-sm text-ink-soft">
            {listings.length === 0
              ? "Nothing up yet."
              : `${listings.length} listing${listings.length === 1 ? "" : "s"}.`}
          </p>
        </div>
        <Link
          href="/sell"
          className="inline-flex items-center gap-1.5 action text-primary-foreground px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors"
        >
          <Plus aria-hidden className="size-4" />
          Sell something
        </Link>
      </header>

      {listings.length === 0 ? (
        <p className="px-4 py-16 text-ink-soft sm:px-6">
          Put up the first thing you are done with — a textbook from last semester is the usual
          place to start.
        </p>
      ) : (
        <ul className="divide-y divide-rule">
          {listings.map((listing) => (
            <li
              key={listing.id}
              className={`flex flex-wrap items-center gap-3 px-4 py-3 sm:px-6 ${
                listing.status === "REMOVED" || listing.status === "SOLD" ? "bg-paper-sunk" : ""
              }`}
            >
              <Thumb src={listing.images[0]?.url} alt="" size="size-14" />

              <div className="min-w-0 flex-1">
                <Link
                  href={`/listing/${listing.slug}`}
                  className="rounded-sm text-sm font-medium text-ink hover:underline"
                >
                  {listing.title}
                </Link>
                <p className="text-label text-ink-faint">
                  {listing.category.name} · listed {listedAgo(listing.createdAt)} ·{" "}
                  {listing.viewCount} view{listing.viewCount === 1 ? "" : "s"}
                  {listing._count.cartItems > 0
                    ? ` · in ${listing._count.cartItems} cart${listing._count.cartItems === 1 ? "" : "s"}`
                    : ""}
                </p>
              </div>

              <span className="text-sm tabular-nums text-ink">
                {formatRupees(listing.priceInPaise)}
              </span>

              <span className={`w-20 text-right text-label ${STATUS_WORD[listing.status].className}`}>
                {STATUS_WORD[listing.status].label}
              </span>

              {listing.status === "ACTIVE" || listing.status === "DRAFT" ? (
                <form action={withdrawListing}>
                  <input type="hidden" name="productId" value={listing.id} />
                  <button
                    type="submit"
                    /* Six rows, six buttons reading "Take it down". Sighted
                       readers get the row; a screen-reader user running
                       through the controls gets six identical names. The
                       visible words lead so the name still matches what is
                       on screen. */
                    aria-label={`Take it down — ${listing.title}`}
                    className="rounded-sm px-2 py-1 text-label text-ink-faint transition-colors hover:text-alert"
                  >
                    Take it down
                  </button>
                </form>
              ) : null}

              {listing.status === "REMOVED" ? (
                <form action={relistListing}>
                  <input type="hidden" name="productId" value={listing.id} />
                  <button
                    type="submit"
                    aria-label={`Put it back up — ${listing.title}`}
                    className="rounded-sm border border-rule-strong px-2 py-1 text-label text-ink transition-colors hover:bg-paper-sunk"
                  >
                    Put it back up
                  </button>
                </form>
              ) : null}

              {listing.status === "RESERVED" ? (
                <Link href="/dashboard" className="rounded-sm px-2 py-1 text-label text-ink-faint underline">
                  Someone is collecting
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
