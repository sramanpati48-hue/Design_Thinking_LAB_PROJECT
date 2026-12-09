import Link from "next/link";
import { conditionLabel, formatRupees } from "@/lib/format";
import type { ListingCardData } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { Tilt } from "@/components/ui/tilt";
import { ListingImage } from "./listing-image";
import { StatusChip } from "./status-chip";

/**
 * A listing is a drawing-sheet title block: the photograph, the item, then a
 * grid of labelled cells divided by hairlines. Price, condition, who is
 * selling and where they will meet are the four things that decide whether a
 * student clicks, so they are the four cells.
 *
 * Price is set in ink, not marigold. A grid of marigold prices is decoration
 * — see the colour rule in DESIGN.md.
 *
 * `headingLevel` exists because a card's title is a heading, and what level
 * it should be depends on what encloses it. Under a section with its own
 * <h2> ("Recently listed") a card is an <h3>; sitting directly under the
 * page's <h1>, as the newest listing does in the hero and every result does
 * on browse, a fixed <h3> would skip a level.
 */
export function ListingCard({
  listing,
  sizes,
  priority = false,
  className,
  headingLevel = 3,
}: {
  listing: ListingCardData;
  sizes: string;
  priority?: boolean;
  className?: string;
  headingLevel?: 2 | 3;
}) {
  const image = listing.images[0];
  const Heading = headingLevel === 2 ? "h2" : "h3";

  return (
    <Tilt className={cn("flex", className)}>
      <article
        /* The card carries its category's hue, so the accent bar, the title
           on hover and the product render behind it all agree. Products hang
           off child categories; the colour belongs to the top-level parent. */
        data-cat={listing.category.parent?.slug ?? listing.category.slug}
        className="group/card raised-interactive relative flex flex-1 flex-col overflow-hidden"
      >
        {/* A hairline of the category colour along the top edge. It is the
            cheapest way to make a mixed grid scannable by category before a
            single word is read. */}
        <span
          aria-hidden
          className="absolute inset-x-0 top-0 z-10 h-[3px] bg-[var(--cat)] opacity-70 transition-opacity duration-200 group-hover/card:opacity-100"
        />
        <Link
          href={`/listing/${listing.slug}`}
          className="flex flex-1 flex-col transition-colors hover:[&_.card-title]:text-[var(--cat)]"
        >
          {/* The photograph grows inside a fixed frame rather than the
              frame growing: `scale` on the image with `overflow-hidden`
              on the parent costs one composited transform and moves no
              layout. Scaling the card instead would reflow the grid. */}
          <div className="relative aspect-square overflow-hidden border-b border-rule bg-paper-sunk [&_img]:transition-transform [&_img]:duration-500 [&_img]:ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/card:[&_img]:scale-[1.06]">
            {image ? (
              <ListingImage src={image.url} alt={listing.title} sizes={sizes} priority={priority} />
            ) : (
              <span className="grid h-full place-items-center text-label text-ink-faint">
                No photo yet
              </span>
            )}
            <StatusChip status={listing.status} />
            {/* The photograph sits *under* the rest of the card, so it gets
                an inner shadow along the bottom edge where the title block
                overlaps it. One gradient, and the two planes stop looking
                like one flat image. */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-black/10 to-transparent"
            />
          </div>

          {/* Two lines' worth of room whether the title needs it or not, so
              every title block in a row starts on the same line. A title
              block that does not line up with its neighbours is just a box. */}
          <Heading className="card-title line-clamp-2 min-h-[3.7rem] px-3 py-2.5 text-sm font-medium leading-snug text-ink transition-colors">
            {listing.title}
          </Heading>

          <div className="mt-auto border-t border-rule">
            <div className="grid grid-cols-2 divide-x divide-rule">
              <div className="cell">
                <span className="cell-label">Price</span>
                <span className="text-sm font-semibold text-ink" data-numeric>
                  {formatRupees(listing.priceInPaise)}
                </span>
              </div>
              <div className="cell">
                <span className="cell-label">Condition</span>
                <span className="truncate text-sm text-ink">
                  {conditionLabel(listing.condition)}
                </span>
              </div>
            </div>
            {/* Pickup gets the full width. Split in two it truncated on every
                card, and half a meeting place is no use to anyone. */}
            <div className="border-t border-rule bg-paper-sunk/40">
              <div className="cell">
                <span className="cell-label">Meet at</span>
                <span className="truncate text-sm text-ink-soft">
                  {listing.pickupArea ?? "Ask the seller"}
                </span>
              </div>
            </div>
          </div>
        </Link>
      </article>
    </Tilt>
  );
}
