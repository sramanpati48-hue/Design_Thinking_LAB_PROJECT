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
 */
export const DEMO = process.env.DEMO_MODE === "true";
