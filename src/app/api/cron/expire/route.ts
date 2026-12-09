import { timingSafeEqual } from "node:crypto";

import { NextResponse, type NextRequest } from "next/server";

import { DEMO } from "@/lib/demo/mode";
import { env } from "@/lib/env";
import { expireStaleReservations, warnExpiringReservations } from "@/lib/orders";
import { pruneRateLimits } from "@/lib/rate-limit";

/**
 * The scheduled reservation sweep.
 *
 * Reservations also expire opportunistically on the read paths where
 * staleness would show, which is enough for a demo and not enough for a
 * deployment: if nobody loads the cart for two days, nothing returns to
 * sale. This is the clock that does not depend on someone visiting.
 *
 * Authorised by a bearer token rather than a session. Vercel Cron sends
 * `Authorization: Bearer $CRON_SECRET`, and the endpoint writes to every
 * live reservation in the system, so it is not left open.
 *
 * `timingSafeEqual` rather than `===`: string comparison bails at the first
 * differing byte, and the time it takes leaks how much of the token the
 * caller got right. The guess is cheap to make millions of times.
 */
export const dynamic = "force-dynamic";

function authorised(request: NextRequest): boolean {
  const secret = env.CRON_SECRET;
  /* No secret configured. Development only — `env.ts` refuses to boot
     production without one. */
  if (!secret) return env.NODE_ENV !== "production";

  const header = request.headers.get("authorization") ?? "";
  const presented = header.startsWith("Bearer ") ? header.slice(7) : "";

  const a = Buffer.from(presented);
  const b = Buffer.from(secret);
  if (a.length !== b.length) return false;

  return timingSafeEqual(a, b);
}

export async function GET(request: NextRequest) {
  /* A demonstration build keeps its reservations in each visitor's own
     cookie, where no scheduled job can reach them, and has no rate-limit
     table to prune. Answered before the authorisation check because there
     is nothing here to protect — and because a demo sets no CRON_SECRET,
     so the check would otherwise turn every scheduled run into a 401. */
  if (DEMO) {
    return NextResponse.json({ demo: true, warned: 0, expired: 0, pruned: 0 });
  }

  if (!authorised(request)) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  /* Warn first, then expire. The other order would expire a reservation and
     then warn about the one that just ended. */
  const warned = await warnExpiringReservations();
  const expired = await expireStaleReservations(true);
  /* Housekeeping, not correctness: closed rate-limit windows are dead rows. */
  const pruned = await pruneRateLimits();

  return NextResponse.json({ warned, expired, pruned, at: new Date().toISOString() });
}
