import { SORTS, type BrowseParams, type Sort } from "@/lib/browse-params";
import { AutoSubmitForm } from "./auto-submit-form";
import { HiddenParams } from "./hidden-params";

export function SortControl({ params }: { params: BrowseParams }) {
  /* "Best match" is meaningless with nothing to match against. */
  const options = (Object.keys(SORTS) as Sort[]).filter(
    (sort) => sort !== "relevance" || params.q !== "",
  );

  return (
    <AutoSubmitForm className="flex items-center gap-2">
      <HiddenParams params={params} except={["sort"]} />
      <label htmlFor="sort" className="text-label text-ink-faint">
        Sort
      </label>
      <select
        id="sort"
        name="sort"
        defaultValue={params.sort}
        className="h-8 control border border-rule bg-paper-raised px-2 text-sm text-ink"
      >
        {options.map((sort) => (
          <option key={sort} value={sort}>
            {SORTS[sort]}
          </option>
        ))}
      </select>
      <button type="submit" className="sr-only">
        Apply sort
      </button>
    </AutoSubmitForm>
  );
}
