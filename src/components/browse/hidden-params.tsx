import type { BrowseParams } from "@/lib/browse-params";

/**
 * The browse page carries its state in the URL, and a GET form only submits
 * its own fields. Anything a given form does not show, it has to carry
 * forward — otherwise sorting would silently clear the filters.
 */
export function HiddenParams({
  params,
  except,
}: {
  params: BrowseParams;
  except: (keyof BrowseParams)[];
}) {
  const skip = new Set(except);
  const fields: React.ReactNode[] = [];

  if (!skip.has("q") && params.q) {
    fields.push(<input key="q" type="hidden" name="q" value={params.q} />);
  }
  if (!skip.has("category") && params.category) {
    fields.push(<input key="category" type="hidden" name="category" value={params.category} />);
  }
  if (!skip.has("condition")) {
    for (const value of params.condition) {
      fields.push(<input key={`condition-${value}`} type="hidden" name="condition" value={value} />);
    }
  }
  if (!skip.has("department")) {
    for (const value of params.department) {
      fields.push(
        <input key={`department-${value}`} type="hidden" name="department" value={value} />,
      );
    }
  }
  if (!skip.has("min") && params.min !== undefined) {
    fields.push(<input key="min" type="hidden" name="min" value={params.min} />);
  }
  if (!skip.has("max") && params.max !== undefined) {
    fields.push(<input key="max" type="hidden" name="max" value={params.max} />);
  }
  if (!skip.has("sort")) {
    fields.push(<input key="sort" type="hidden" name="sort" value={params.sort} />);
  }

  return <>{fields}</>;
}
