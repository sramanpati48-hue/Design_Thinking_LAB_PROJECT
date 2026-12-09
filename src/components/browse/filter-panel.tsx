import { conditionLabel } from "@/lib/format";
import { CONDITIONS, type BrowseParams } from "@/lib/browse-params";
import { AutoSubmitForm } from "./auto-submit-form";
import { HiddenParams } from "./hidden-params";

type Category = { name: string; slug: string; count: number };

/**
 * Filters as a stack of labelled groups divided by hairlines — the same cell
 * language as a title block, used here for controls instead of facts.
 */
export function FilterPanel({
  params,
  categories,
  departments,
  bounds,
}: {
  params: BrowseParams;
  categories: Category[];
  departments: string[];
  bounds: { min: number; max: number };
}) {
  return (
    <AutoSubmitForm className="divide-y divide-rule">
      <HiddenParams params={params} except={["category", "condition", "department", "min", "max"]} />

      <Group label="Category">
        <Radio name="category" value="" checked={params.category === ""} label="Everything" />
        {categories.map((category) => (
          <Radio
            key={category.slug}
            name="category"
            value={category.slug}
            checked={params.category === category.slug}
            label={category.name}
            count={category.count}
          />
        ))}
      </Group>

      <Group label="Condition">
        {CONDITIONS.map((condition) => (
          <Check
            key={condition}
            name="condition"
            value={condition}
            checked={params.condition.includes(condition)}
            label={conditionLabel(condition)}
          />
        ))}
      </Group>

      <Group label="Price">
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="filter-min">
            Lowest price in rupees
          </label>
          <input
            id="filter-min"
            type="number"
            name="min"
            inputMode="numeric"
            min={0}
            placeholder={`₹${bounds.min}`}
            defaultValue={params.min ?? ""}
            className="h-8 w-full min-w-0 control border border-rule bg-paper-raised px-2 text-sm text-ink placeholder:text-ink-faint"
          />
          <span className="text-sm text-ink-faint" aria-hidden>
            to
          </span>
          <label className="sr-only" htmlFor="filter-max">
            Highest price in rupees
          </label>
          <input
            id="filter-max"
            type="number"
            name="max"
            inputMode="numeric"
            min={0}
            placeholder={`₹${bounds.max}`}
            defaultValue={params.max ?? ""}
            className="h-8 w-full min-w-0 control border border-rule bg-paper-raised px-2 text-sm text-ink placeholder:text-ink-faint"
          />
        </div>
      </Group>

      {departments.length > 1 && (
        <Group label="Seller's branch">
          {departments.map((department) => (
            <Check
              key={department}
              name="department"
              value={department}
              checked={params.department.includes(department)}
              label={department}
            />
          ))}
        </Group>
      )}

      {/* Always present, not only when JavaScript is. The auto-submit on
          checkboxes is an enhancement on top of this button, never instead
          of it — and price inputs need it either way. */}
      <div className="px-4 py-3">
        <button
          type="submit"
          className="h-9 w-full pressable border border-rule px-3 text-sm font-medium text-ink transition-colors hover:border-rule-strong hover:bg-paper-sunk"
        >
          Apply filters
        </button>
      </div>
    </AutoSubmitForm>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset className="px-4 py-3.5">
      <legend className="mb-2 text-label font-semibold text-ink">{label}</legend>
      <div className="space-y-1.5">{children}</div>
    </fieldset>
  );
}

function Radio({
  name,
  value,
  checked,
  label,
  count,
}: {
  name: string;
  value: string;
  checked: boolean;
  label: string;
  count?: number;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-soft has-checked:text-ink">
      <input
        type="radio"
        name={name}
        value={value}
        defaultChecked={checked}
        className="size-3.5 shrink-0 accent-[var(--marigold)]"
      />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count !== undefined && (
        <span className="shrink-0 text-label text-ink-faint" data-numeric>
          {count}
        </span>
      )}
    </label>
  );
}

function Check({
  name,
  value,
  checked,
  label,
}: {
  name: string;
  value: string;
  checked: boolean;
  label: string;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-soft has-checked:text-ink">
      <input
        type="checkbox"
        name={name}
        value={value}
        defaultChecked={checked}
        className="size-3.5 shrink-0 accent-[var(--marigold)]"
      />
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </label>
  );
}
