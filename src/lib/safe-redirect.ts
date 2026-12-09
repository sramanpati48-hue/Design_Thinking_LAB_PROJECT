/**
 * Sign-in carries a `next` parameter so a student lands back where they were.
 * That parameter is attacker-controllable, and a bare redirect to it is an
 * open redirect: `/sign-in?next=https://evil.example` would bounce them off
 * the site wearing our name.
 *
 * Only same-site absolute paths are allowed through. `//evil.example` is a
 * protocol-relative URL, not a path, so the second character is checked too.
 */
export function safeNext(value: string | null | undefined, fallback = "/"): string {
  if (!value) return fallback;
  if (!value.startsWith("/")) return fallback;
  if (value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}
