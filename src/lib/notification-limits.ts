/**
 * Split out of `notifications.ts` because that module is `server-only` and
 * the header bell is a Client Component. A `import type` is erased at
 * compile time and costs nothing, but importing a *value* drags the whole
 * module — Prisma included — into the browser bundle, and the build fails.
 *
 * The same split exists for `upload-limits.ts`, for the same reason.
 */

/** Above this the badge stops counting and says "9+". */
export const UNREAD_CAP = 9;

/** How many the header panel previews before "See all". */
export const PANEL_SIZE = 6;
