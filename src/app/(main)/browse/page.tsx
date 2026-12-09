import type { Metadata } from "next";
import Link from "next/link";
import { Search, SlidersHorizontal } from "lucide-react";
import { browseHref, hasActiveFilters, parseBrowseParams } from "@/lib/browse-params";
import { getPriceBounds, getSellerDepartments, searchListings } from "@/lib/search";
import { getCategoryStrip } from "@/lib/queries";
import { ListingCard } from "@/components/listing/listing-card";
import { FilterPanel } from "@/components/browse/filter-panel";
import { SortControl } from "@/components/browse/sort-control";
import { ActiveFilters } from "@/components/browse/active-filters";
import { Pagination } from "@/components/browse/pagination";
import { HiddenParams } from "@/components/browse/hidden-params";
import { StaggerItem, StaggerList } from "@/components/motion/reveal";

export const metadata: Metadata = { title: "Browse" };

const CARD_SIZES =
  "(min-width: 1280px) 15rem, (min-width: 1024px) 18rem, (min-width: 480px) 45vw, 90vw";

export default async function BrowsePage(props: PageProps<"/browse">) {
  const params = parseBrowseParams(await props.searchParams);

  const [results, categories, departments, bounds] = await Promise.all([
    searchListings(params),
    getCategoryStrip(),
    getSellerDepartments(),
    getPriceBounds(),
  ]);

  const categoryName =
    categories.find((category) => category.slug === params.category)?.name ?? null;

  const filters = (
    <FilterPanel
      params={params}
      categories={categories}
      departments={departments}
      bounds={bounds}
    />
  );

  return (
    <div>
      {/* Search sits above everything and carries the current filters with
          it, so refining a term does not silently drop them. */}
      <div className="border-b border-rule px-4 py-4 sm:px-6">
        <form action="/browse" method="get" role="search" className="flex w-full max-w-2xl">
          <HiddenParams params={params} except={["q", "sort", "page"]} />
          <label htmlFor="browse-search" className="sr-only">
            Search listings
          </label>
          <input
            id="browse-search"
            type="search"
            name="q"
            autoComplete="off"
            defaultValue={params.q}
            placeholder="Search listings"
            className="h-10 min-w-0 flex-1 control rounded-r-none border border-rule bg-paper-raised px-3 text-sm text-ink placeholder:text-ink-faint"
          />
          <button
            type="submit"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 action rounded-l-none px-4 text-sm font-semibold text-primary-foreground"
          >
            <Search className="size-4" aria-hidden />
            Search
          </button>
        </form>
      </div>

      <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
        {/* On a phone the filters are a disclosure rather than a column.
            <details> needs no JavaScript and no focus management.

            Closed by default even when filters are active: opening it would
            push every result below the fold on arrival, and the chips in the
            results header already say what is narrowing them. */}
        <details className="group/filters border-b border-rule lg:hidden">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium text-ink">
            <SlidersHorizontal className="size-4 text-ink-faint" aria-hidden />
            Filters
            <span className="ml-auto text-label text-ink-faint group-open/filters:hidden">Show</span>
            <span className="ml-auto hidden text-label text-ink-faint group-open/filters:inline">
              Hide
            </span>
          </summary>
          <div className="border-t border-rule">{filters}</div>
        </details>

        <aside
          aria-label="Filters"
          className="hidden border-r border-rule lg:block"
        >
          {filters}
        </aside>

        <section className="px-4 py-5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <h1 className="text-h2 font-semibold text-ink">
              {params.q ? (
                <>
                  <span data-numeric>{results.total}</span>
                  {results.total === 1 ? " result for " : " results for "}
                  <span className="text-ink-soft">“{params.q}”</span>
                </>
              ) : (
                <>
                  <span data-numeric>{results.total}</span>
                  {results.total === 1 ? " listing" : " listings"}
                </>
              )}
            </h1>
            {results.total > 0 && <SortControl params={params} />}
          </div>

          <div className="mt-3">
            <ActiveFilters params={params} categoryName={categoryName} />
          </div>

          {results.listings.length > 0 ? (
            <>
              <StaggerList className="mt-5 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {results.listings.map((listing, index) => (
                  <StaggerItem key={listing.id} className="flex">
                    <ListingCard
                      listing={listing}
                      className="w-full"
                      sizes={CARD_SIZES}
                      priority={index < 4}
                      headingLevel={2}
                    />
                  </StaggerItem>
                ))}
              </StaggerList>
              <Pagination params={params} page={results.page} pageCount={results.pageCount} />
            </>
          ) : (
            <EmptyState query={params.q} filtered={hasActiveFilters(params)} params={params} />
          )}
        </section>
      </div>
    </div>
  );
}

function EmptyState({
  query,
  filtered,
  params,
}: {
  query: string;
  filtered: boolean;
  params: ReturnType<typeof parseBrowseParams>;
}) {
  return (
    <div className="mt-6 border border-dashed border-rule px-5 py-12">
      <p className="max-w-[48ch] text-sm leading-relaxed text-ink-soft">
        {query && filtered
          ? `Nothing matching “${query}” with those filters. Try clearing a filter, or search for something broader.`
          : query
            ? `Nothing matching “${query}” yet. Try a broader search — one word usually works better than three.`
            : "Nothing matches those filters yet. Try widening the price range or picking another category."}
      </p>

      <div className="mt-4 flex flex-wrap gap-3">
        {filtered && (
          <Link
            href={browseHref(params, {
              category: "",
              condition: [],
              department: [],
              min: undefined,
              max: undefined,
            })}
            className="inline-flex h-9 items-center pressable border border-rule px-3 text-sm font-medium text-ink transition-colors hover:border-rule-strong hover:bg-paper-sunk"
          >
            Clear the filters
          </Link>
        )}
        {query && (
          <Link
            href={browseHref(params, { q: "" })}
            className="inline-flex h-9 items-center pressable border border-rule px-3 text-sm font-medium text-ink transition-colors hover:border-rule-strong hover:bg-paper-sunk"
          >
            See everything instead
          </Link>
        )}
      </div>
    </div>
  );
}
