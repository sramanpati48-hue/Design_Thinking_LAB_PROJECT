/**
 * URL slugs. Pure, so forms can preview the resulting link as you type.
 */

/** "Casio FX-991EX Calculator!" → "casio-fx-991ex-calculator" */
export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    // Strip combining marks so "Café" becomes "cafe" rather than "caf".
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

/**
 * Listing slug.
 *
 * Two students selling "Engineering Mathematics" would collide, so a short
 * discriminator is appended. It comes from the row id rather than a random
 * value, which keeps the slug stable across edits.
 */
export function productSlug(title: string, id: string): string {
  const base = slugify(title) || "listing";
  return `${base}-${id.slice(-6).toLowerCase()}`;
}
