import { headers } from "next/headers";

import { THEME_SCRIPT } from "@/lib/theme";

/**
 * Applies the theme class before the browser paints anything.
 *
 * The nonce is not optional. `proxy.ts` sends a CSP whose `script-src` is
 * `'self' 'nonce-…' 'strict-dynamic'` in production, with no
 * `'unsafe-inline'` — which is the point of having a nonce at all. An
 * inline script without one is blocked, and the site loads in the wrong
 * theme with a console error nobody reads.
 */
export async function ThemeScript() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <script
      nonce={nonce}
      // The content is a module-level constant in this repository, not
      // anything a user can reach. It is inline rather than a file so it
      // runs before the first paint.
      dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }}
    />
  );
}
