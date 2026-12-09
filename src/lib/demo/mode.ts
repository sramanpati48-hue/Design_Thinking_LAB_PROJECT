/**
 * Demo mode.
 *
 * A build with DEMO_MODE=true runs with no database and no accounts: the
 * catalogue is a snapshot committed to the repository, and each visitor's
 * cart and orders live in their own cookie. It exists so the product can be
 * shown — browse, cart, checkout, the pickup-code handover — on a host with
 * nothing provisioned behind it.
 *
 * It is a demonstration, not a deployment. Nothing written in demo mode
 * outlives the cookie, every visitor is the same seeded student, and listing,
 * reporting and moderation are turned off rather than faked.
 *
 * Read straight from process.env rather than from `@/lib/env`, because env.ts
 * relaxes its own required variables when this is set and would otherwise
 * import itself in a circle.
 *
 * Two names, because this has to survive the trip to a host. `DEMO_MODE` is
 * what you set locally, and it is read at runtime. `NEXT_PUBLIC_DEMO_MODE`
 * is substituted into the bundle at build time, which is what makes a
 * deploy work on a host that applies its build variables to the build and
 * not to the running server — Vercel's `build.env` and Netlify's
 * `[build.environment]` both behave that way. Whether this build is a
 * demonstration is settled when it is built, so baking it in is not a
 * workaround but the accurate thing to do.
 */
export const DEMO =
  process.env.NEXT_PUBLIC_DEMO_MODE === "true" || process.env.DEMO_MODE === "true";
