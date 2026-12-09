import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "./auth";
import { DEMO } from "./demo/mode";
import { demoUser } from "./demo/data";

/**
 * In a demo build every visitor is the same seeded student. There is no
 * sign-in, no session cookie and no user table to check against, so the
 * session is a constant rather than a lookup.
 */
function demoSession() {
  return {
    user: { ...demoUser, emailVerified: true, banned: false },
    session: {
      id: "demo-session",
      userId: demoUser.id,
      expiresAt: new Date(Date.now() + 86_400_000),
      createdAt: demoUser.createdAt,
      updatedAt: demoUser.updatedAt,
      token: "demo",
    },
  } as unknown as NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>;
}

/**
 * The signed-in user, or null. Wrapped in React's `cache` so that a header, a
 * page and a nested component all reading the session in one request cost a
 * single lookup.
 */
export const getSession = cache(async () => {
  if (DEMO) return demoSession();
  return auth.api.getSession({ headers: await headers() });
});

export type SessionUser = NonNullable<Awaited<ReturnType<typeof getSession>>>["user"];

/**
 * The signed-in user, or a redirect to sign-in.
 *
 * Pages that are listed in `proxy.ts` already bounce a visitor with no
 * session cookie, but that check is optimistic — it reads a cookie and never
 * asks the database. This is the one that decides.
 */
export async function requireUser(next: string) {
  const session = await getSession();
  if (!session) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  return session;
}

/**
 * An admin, or a 404.
 *
 * Deliberately `notFound()` rather than a 403. Telling an unauthorised
 * visitor that `/admin` exists and that they are merely not allowed in is
 * free reconnaissance; a student poking at URLs learns nothing from a page
 * that does not appear to exist.
 *
 * The role is read from the session the server just loaded, never from
 * anything the client sent, and `role` is declared `input: false` in the
 * Better Auth config so no sign-up body can set it.
 */
export async function requireAdmin() {
  /* Moderation acts on records a demo build does not have, and the demo
     student is not an admin. The page stays a 404, as it does for anyone
     else without the role. */
  if (DEMO) notFound();

  const session = await getSession();
  if (!session || session.user.role !== "ADMIN") notFound();
  return session;
}
