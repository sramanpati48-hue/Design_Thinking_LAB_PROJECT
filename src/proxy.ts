import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

import { DEMO } from "@/lib/demo/mode";

/**
 * Route guards and the Content-Security-Policy.
 *
 * In Next 16 this file is `proxy.ts`; it was `middleware.ts` up to 15, so
 * almost every tutorial still uses the old name.
 */

const PROTECTED = ["/sell", "/listings", "/cart", "/orders", "/dashboard", "/admin"];

/**
 * The policy.
 *
 * Built per request because `script-src` carries a nonce. The alternative —
 * `'unsafe-inline'` — would make the whole header decorative, since the
 * injected script an attacker wants to run is inline by definition.
 *
 * `'strict-dynamic'` lets Next's own bootstrap script load the chunks it
 * needs without us enumerating them, and it makes host allowlists in
 * `script-src` moot, which is the point: a host allowlist is only as good
 * as the least careful file on that host.
 *
 * Development is looser and has to be. Turbopack's HMR client uses `eval`
 * and opens a websocket, and `'strict-dynamic'` stops its injected scripts
 * from running at all. Writing a policy strict enough to break the dev
 * server teaches you nothing about production, so the two differ, openly.
 *
 * `style-src` keeps `'unsafe-inline'`. Next inlines critical CSS and React
 * sets style attributes; a stylesheet cannot execute script, so the risk is
 * CSS-based exfiltration rather than code execution. Nonce-ing styles would
 * mean giving up on both, for much less.
 */
function contentSecurityPolicy(nonce: string, isDev: boolean, secure: boolean): string {
  const scriptSrc = isDev
    ? `'self' 'unsafe-inline' 'unsafe-eval'`
    : `'self' 'nonce-${nonce}' 'strict-dynamic'`;

  /* The HMR websocket in development; nothing third-party in production. */
  const connectSrc = isDev ? `'self' ws: wss:` : `'self'`;

  return [
    `default-src 'self'`,
    `script-src ${scriptSrc}`,
    `style-src 'self' 'unsafe-inline'`,
    /* `data:` for the blurred placeholders baked into listing cards,
       `blob:` for the object URLs the photo picker makes before upload. */
    `img-src 'self' data: blob: https://res.cloudinary.com`,
    `font-src 'self' data:`,
    `connect-src ${connectSrc}`,
    /* Nothing here needs a plugin, an applet, or an iframe. */
    `object-src 'none'`,
    `frame-src 'none'`,
    /* Clickjacking: this says what X-Frame-Options says, to browsers that
       read the modern directive. Both are set. */
    `frame-ancestors 'none'`,
    /* A dangling-markup injection cannot retarget a form at its own server. */
    `form-action 'self'`,
    `base-uri 'self'`,
    /* Keyed to the transport, not to the build. `next start` runs with
       NODE_ENV=production, so gating this on the build sent it over plain
       HTTP as well — and it tells the browser to re-fetch every stylesheet
       and script over https://, which a local server is not listening for.
       The page then arrives with no CSS and no JavaScript. */
    ...(secure ? [`upgrade-insecure-requests`] : []),
  ].join("; ");
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isDev = process.env.NODE_ENV !== "production";

  /* `randomUUID` is cryptographically random, which is the only property a
     nonce needs: it must not be guessable before the response is sent. */
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");

  /* Behind Netlify the connection to the browser is HTTPS even though the
     request arriving here is not, so the forwarded header decides. */
  const secure =
    request.headers.get("x-forwarded-proto") === "https" ||
    request.nextUrl.protocol === "https:";

  const csp = contentSecurityPolicy(nonce, isDev, secure);

  /**
   * Route protection.
   *
   * This is an **optimistic** check and nothing more. It looks for the
   * presence of a session cookie so a signed-out student gets a sign-in
   * form instead of a flash of an empty dashboard. It does not validate the
   * session, and it must not be mistaken for authorisation:
   *
   *   - a cookie can be forged or stale, and this never asks the database;
   *   - Next's own guidance is that proxy is for optimistic checks, not
   *     session management.
   *
   * Every protected page re-reads the session server-side through
   * `getSession()`, and every Server Action re-checks it before writing.
   * Those are the decisions that count. This only saves a wasted render.
   */
  const needsAccount = PROTECTED.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  /* A demo build has no sign-in and therefore no session cookie, but every
     visitor is treated as a signed-in student. Without this the guard would
     bounce them off every page that matters. Imported rather than read from
     the environment here: the flag has two names for build-time and runtime
     hosts, and duplicating that test is how this file ends up disagreeing
     with the rest of the application. */
  if (!DEMO && needsAccount && !getSessionCookie(request, { cookiePrefix: "campuscart" })) {
    /* Carry where they were going, so signing in finishes the journey
       instead of dumping them on the home page. `safeNext` re-checks this on
       the way back out — it arrives from the URL and is not to be trusted. */
    const signIn = new URL("/sign-in", request.url);
    signIn.searchParams.set("next", `${pathname}${search}`);
    const redirect = NextResponse.redirect(signIn);
    redirect.headers.set("Content-Security-Policy", csp);
    return redirect;
  }

  /* The nonce goes out on the request so Next can stamp it onto the script
     tags it renders, and on the response so the browser enforces it. Both
     are required; one without the other either blocks our own scripts or
     allows everyone's. */
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  /* Skip static assets and the auth API itself. */
  matcher: ["/((?!api/auth|_next/static|_next/image|uploads|favicon.ico).*)"],
};
