import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { db } from "@/lib/db";
import { DEMO } from "@/lib/demo/mode";
import { readState } from "@/lib/demo/state";
import { ReportListing } from "@/components/listing/report-listing";
import { getSession } from "@/lib/session";
import { getListingBySlug, getRelatedListings, type ListingDetail } from "@/lib/queries";
import {
  conditionLabel,
  conditionNote,
  discountPercent,
  formatRupees,
  listedAgo,
} from "@/lib/format";
import { Gallery } from "@/components/listing/gallery";
import { AddToCart } from "@/components/listing/add-to-cart";
import { ListingCard } from "@/components/listing/listing-card";
import { StatusChip } from "@/components/listing/status-chip";

export async function generateMetadata(
  props: PageProps<"/listing/[slug]">,
): Promise<Metadata> {
  const { slug } = await props.params;
  const listing = await getListingBySlug(slug);
  if (!listing) return { title: "Listing not found" };
  return {
    title: listing.title,
    description: listing.description.slice(0, 160),
  };
}

export default async function ListingPage(props: PageProps<"/listing/[slug]">) {
  const { slug } = await props.params;
  const listing = await getListingBySlug(slug);
  if (!listing) notFound();

  const session = await getSession();
  const [related, cartItem] = await Promise.all([
    getRelatedListings(listing.category.parent?.slug ?? listing.category.slug, listing.id),
    DEMO
      ? readState().then((state) => (state.cart.includes(listing.slug) ? { id: listing.slug } : null))
      : session
        ? db.cartItem.findUnique({
            where: { userId_productId: { userId: session.user.id, productId: listing.id } },
            select: { id: true },
          })
        : null,
  ]);

  const isOwnListing = session?.user.id === listing.seller.id;
  const discount = discountPercent(listing.priceInPaise, listing.mrpInPaise);
  const parent = listing.category.parent;

  return (
    <div>
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-1 border-b border-rule px-4 py-2.5 text-label text-ink-faint sm:px-6"
      >
        <Link href="/browse" className="rounded-sm hover:text-ink">
          Browse
        </Link>
        {parent && (
          <>
            <ChevronRight className="size-3" aria-hidden />
            <Link href={`/browse?category=${parent.slug}`} className="rounded-sm hover:text-ink">
              {parent.name}
            </Link>
          </>
        )}
        <ChevronRight className="size-3" aria-hidden />
        <span className="text-ink-soft">{listing.category.name}</span>
      </nav>

      <div className="grid gap-8 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-10">
        <div className="relative">
          <Gallery images={listing.images} title={listing.title} />
          {listing.status !== "ACTIVE" && (
            <div className="pointer-events-none absolute inset-0">
              <StatusChip status={listing.status} />
            </div>
          )}
        </div>

        <div className="min-w-0">
          <h1 className="text-h1 font-semibold text-ink">{listing.title}</h1>

          {/* The hero price is the one place marigold is spent on a number. */}
          <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-h1 font-bold text-marigold-deep" data-numeric>
              {formatRupees(listing.priceInPaise)}
            </span>
            {listing.mrpInPaise && discount && (
              <>
                <span className="text-sm text-ink-faint line-through" data-numeric>
                  {formatRupees(listing.mrpInPaise)}
                </span>
                <span className="text-sm text-ink-soft" data-numeric>
                  {discount}% off new
                </span>
              </>
            )}
          </div>

          {/* The title block: the facts, in labelled cells. */}
          <dl className="mt-5 grid grid-cols-2 overflow-hidden rounded-[var(--radius)] border border-rule sm:grid-cols-4">
            <Fact label="Condition" value={conditionLabel(listing.condition)} note={conditionNote(listing.condition)} />
            <Fact label="Listed" value={listedAgo(listing.createdAt)} />
            <Fact label="Category" value={listing.category.name} />
            <Fact label="Meet at" value={listing.pickupArea ?? "Ask the seller"} />
          </dl>

          <div className="mt-6">
            {isOwnListing ? (
              <p className="border border-dashed border-rule px-4 py-3 text-sm text-ink-soft">
                This is your listing. Manage it from{" "}
                <Link href="/listings" className="underline underline-offset-2 hover:text-ink">
                  your listings
                </Link>
                .
              </p>
            ) : listing.status === "ACTIVE" ? (
              <AddToCart productId={listing.id} alreadyInCart={Boolean(cartItem)} />
            ) : (
              <p className="border border-dashed border-rule px-4 py-3 text-sm text-ink-soft">
                {listing.status === "SOLD"
                  ? "This one has been handed over. Browse the category for something similar."
                  : "Someone has reserved this. If the pickup falls through it comes back automatically."}
              </p>
            )}
          </div>

          <p className="mt-5 text-label text-ink-faint">
            You pay the seller directly when you meet. CampusCart never holds the money.
          </p>

          <section className="mt-7 border-t border-rule pt-5">
            <h2 className="text-h3 font-semibold text-ink">About this one</h2>
            <p className="mt-2 max-w-[62ch] whitespace-pre-line text-sm leading-relaxed text-ink-soft">
              {listing.description}
            </p>
          </section>

          <SellerPanel seller={listing.seller} />

          {/* Only to someone who could actually be wronged by the listing:
              signed in, and not the person who wrote it. */}
          {session && !isOwnListing && <ReportListing productId={listing.id} />}
        </div>
      </div>

      {related.length > 0 && (
        <section className="border-t border-rule px-4 py-8 sm:px-6">
          <h2 className="border-b border-rule pb-3 text-h2 font-semibold text-ink">
            Others in {parent?.name ?? listing.category.name}
          </h2>
          <ul className="mt-5 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-4">
            {related.map((item) => (
              <li key={item.id} className="flex">
                <ListingCard
                  listing={item}
                  className="w-full"
                  sizes="(min-width: 1024px) 15rem, (min-width: 480px) 45vw, 90vw"
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Fact({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="cell border-b border-r border-rule last:border-r-0 [&:nth-child(2n)]:border-r-0 sm:border-b-0 sm:[&:nth-child(2n)]:border-r">
      <dt className="cell-label">{label}</dt>
      <dd className="text-sm text-ink">
        {value}
        {note && <span className="mt-0.5 block text-label text-ink-faint">{note}</span>}
      </dd>
    </div>
  );
}

function SellerPanel({ seller }: { seller: ListingDetail["seller"] }) {
  const since = seller.createdAt.toLocaleDateString("en-IN", { month: "long", year: "numeric" });

  return (
    <section className="mt-7 border-t border-rule pt-5">
      <h2 className="text-h3 font-semibold text-ink">Who is selling</h2>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4 rounded-[var(--radius)] border border-rule bg-paper-sunk/40 px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink">{seller.name}</p>
          <p className="mt-0.5 font-mono text-label text-ink-soft" data-numeric>
            {seller.rollNumber}
          </p>
          <p className="mt-1 text-label text-ink-faint">
            {seller.department}, on CampusCart since {since}
          </p>
        </div>

        <div className="text-right">
          {seller.ratingCount > 0 ? (
            <>
              <p className="text-sm font-medium text-ink">
                <span data-numeric>{seller.ratingAvg.toFixed(1)}</span> out of 5
              </p>
              <p className="text-label text-ink-faint" data-numeric>
                from {seller.ratingCount} {seller.ratingCount === 1 ? "pickup" : "pickups"}
              </p>
            </>
          ) : (
            <p className="text-label text-ink-faint">No pickups yet</p>
          )}
        </div>
      </div>

      {seller.bio && (
        <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-ink-soft">{seller.bio}</p>
      )}
    </section>
  );
}
