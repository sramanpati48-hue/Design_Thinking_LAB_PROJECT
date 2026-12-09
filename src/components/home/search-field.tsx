import { Search } from "lucide-react";

/**
 * A plain GET form, so a search is a URL a student can bookmark or send to a
 * friend, and so it works before JavaScript loads.
 */
export function SearchField({ listingCount }: { listingCount: number }) {
  return (
    <form action="/browse" method="get" role="search" className="flex w-full max-w-xl">
      <label htmlFor="home-search" className="sr-only">
        Search listings
      </label>
      <input
        id="home-search"
        type="search"
        name="q"
        autoComplete="off"
        placeholder={`Search ${listingCount} listings`}
        className="h-11 min-w-0 flex-1 control rounded-r-none border border-rule bg-paper-raised px-3 text-sm text-ink placeholder:text-ink-faint focus-visible:border-marigold"
      />
      <button
        type="submit"
        className="inline-flex h-11 shrink-0 items-center gap-1.5 action rounded-l-none px-4 text-sm font-semibold text-primary-foreground"
      >
        <Search className="size-4" aria-hidden />
        Search
      </button>
    </form>
  );
}
