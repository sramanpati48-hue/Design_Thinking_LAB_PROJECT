import { DEMO } from "@/lib/demo/mode";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getCategoryStrip, getMarketplaceTotals, getRecentListings } from "@/lib/queries";
import { ListingCard } from "@/components/listing/listing-card";
import { CategoryStrip } from "@/components/home/category-strip";
import { SearchField } from "@/components/home/search-field";
import { HeroField } from "@/components/home/hero-field";
import { HeroMood, HeroWash, RotatingWord } from "@/components/home/hero-mood";
import { SellCta } from "@/components/home/sell-cta";
import { MountItem, MountStagger, Reveal, StaggerItem, StaggerList } from "@/components/motion/reveal";

export default async function HomePage() {
  const [totals, categories, listings] = await Promise.all([
    getMarketplaceTotals(),
    getCategoryStrip(),
    getRecentListings(13),
  ]);

  /* The hero's right-hand side used to be a single card for the newest
     listing. It is now a three-dimensional cloud of what people are
     passing on — many items rather than one, which is closer to what the
     page is actually claiming. The newest listing therefore goes back
     into the grid below, where it is simply the first card. */
  const heroImages = listings.flatMap((listing) => listing.images.map((image) => image.url));

  return (
    <>

      <HeroMood>
      <section className="relative isolate overflow-hidden px-4 py-10 sm:px-6 sm:py-14 lg:min-h-[32rem]">
        {/* The image cloud fills the whole hero rather than a column.
            It was in a 20rem column first and the planes rendered 9-98px
            with most of them at zero opacity — the field needs room to
            travel or there is nothing to see. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-20 hidden lg:block">
          <HeroField images={heroImages} />
        </div>

        {/* Two washes over it. The first is the light falling from the
            top right; the second is a scrim that keeps the sheet opaque
            under the text and lets the cloud through on the right. The
            headline has to stay readable over moving images, and a
            scrim is cheaper and more reliable than restricting where
            the images are allowed to drift. */}
        <HeroWash />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 hidden bg-gradient-to-r from-paper-raised via-paper-raised/92 to-transparent lg:block lg:[--tw-gradient-via-position:48%]"
        />

        <div className="relative lg:max-w-[46ch]">
        <MountStagger>
          <MountItem>
            <h1 className="max-w-[16ch] text-display font-bold text-ink">
              Someone on your campus already owns the <RotatingWord /> you need.
            </h1>
          </MountItem>

          <MountItem>
            <p className="mt-5 max-w-[52ch] text-base leading-relaxed text-ink-soft">
              Textbooks, calculators, lab coats and kettles, passed from the students who are
              done with them to the ones who need them next. You meet, you pay them directly,
              you walk away with it the same day.
            </p>
          </MountItem>

          <MountItem className="mt-7">
            <SearchField listingCount={totals.listings} />
          </MountItem>

          <MountItem className="mt-5">
            <SellCta
              {...(DEMO
                ? { href: "/help", label: "Or see how a pickup works" }
                : {})}
            />
          </MountItem>
        </MountStagger>

        </div>
      </section>

      </HeroMood>

      <CategoryStrip categories={categories} />

      <section className="px-4 py-10 sm:px-6 sm:py-12">
        <Reveal className="flex items-baseline justify-between gap-4 border-b border-rule pb-3" distance={12}>
          <h2 className="text-h2 font-semibold text-ink">Recently listed</h2>
          <Link
            href="/browse"
            className="inline-flex items-center gap-1 rounded-sm text-sm font-medium text-ink-soft transition-colors hover:text-ink"
          >
            See everything
            <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        </Reveal>

        {listings.length > 0 ? (
          <StaggerList className="mt-6 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {listings.map((listing, index) => (
              <StaggerItem key={listing.id} className="flex">
                <ListingCard
                  listing={listing}
                  className="w-full"
                  sizes="(min-width: 1280px) 15rem, (min-width: 1024px) 20rem, (min-width: 480px) 45vw, 90vw"
                  priority={index < 4}
                />
              </StaggerItem>
            ))}
          </StaggerList>
        ) : (
          <div className="mt-6 rounded-[var(--radius)] border border-dashed border-rule bg-paper-sunk/30 px-4 py-10 text-center">
            <p className="text-sm text-ink-soft">
              Nothing is up for sale yet. Be the first — put something up and it shows here
              straight away.
            </p>
            <Link
              href="/sell"
              className="mt-4 inline-flex h-9 items-center action text-primary-foreground px-4 text-sm font-semibold text-primary-foreground shadow-1"
            >
              Put something up for sale
            </Link>
          </div>
        )}
      </section>
    </>
  );
}
