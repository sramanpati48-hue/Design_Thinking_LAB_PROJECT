import "server-only";

import { headers } from "next/headers";

import { db } from "./db";

/**
 * Rate limiting for Server Actions.
 *
 * Better Auth limits its own endpoints (sign-in, sign-up, OTP) through its
 * `rateLimit` config and its own table. This covers everything else: the
 * actions a logged-in student can call in a loop.
 *
 * Fixed window, counted in the database. A sliding window is fairer at the
 * boundary — 2× the limit can pass across two adjacent windows — but it
 * needs a row per request, and a limiter whose job is to reduce load should
 * not be the thing generating it. For "six listings an hour" the boundary
 * case is not worth the write amplification.
 *
 * The counters live in the database rather than in a module-level Map
 * because serverless gives every instance its own memory. Per-instance
 * counters mean the effective limit is the limit times however many
 * instances happen to be warm, which is not a number anyone can reason
 * about.
 *
 * Times are bound from the application clock, never SQL `now()` — see the
 * note in `orders.ts` for what that cost us once already.
 */

export type RateLimitResult =
  | { ok: true; remaining: number }
  | { ok: false; retryAfterSeconds: number };

type Rule = { limit: number; windowMs: number };

/**
 * The rules, named rather than scattered as magic numbers at call sites.
 *
 * These are deliberately generous. A limiter that catches a script but also
 * catches a student listing their whole shelf at the end of term has cost
 * more than it saved.
 */
export const RULES = {
  /** Listing creation. Six an hour is a busy clear-out, not a bot. */
  createListing: { limit: 6, windowMs: 60 * 60 * 1000 },
  /** Reports. Enough to flag a bad run of listings, not enough to brigade. */
  fileReport: { limit: 10, windowMs: 60 * 60 * 1000 },
  /** Re-issuing a pickup code sends an email, so it is worth metering. */
  resendCode: { limit: 5, windowMs: 30 * 60 * 1000 },
  /** Checkout. Unsuccessful attempts included — each one takes row locks. */
  checkout: { limit: 20, windowMs: 10 * 60 * 1000 },
} as const satisfies Record<string, Rule>;

export type RuleName = keyof typeof RULES;

/**
 * Count one request against a rule.
 *
 * The whole thing is a single statement so two concurrent requests cannot
 * both read a count of 5 and both write 6. `ON CONFLICT DO UPDATE` takes a
 * row lock, so the second one blocks, re-reads, and increments what the
 * first actually wrote.
 */
export async function consume(rule: RuleName, subject: string): Promise<RateLimitResult> {
  const { limit, windowMs } = RULES[rule];
  const now = new Date();
  const windowFloor = new Date(now.getTime() - windowMs);
  const key = `${rule}:${subject}`;

  const [row] = await db.$queryRaw<{ count: number; windowStart: Date }[]>`
    INSERT INTO action_rate_limit (key, count, "windowStart")
    VALUES (${key}, 1, ${now})
    ON CONFLICT (key) DO UPDATE SET
      count = CASE
        WHEN action_rate_limit."windowStart" < ${windowFloor} THEN 1
        ELSE action_rate_limit.count + 1
      END,
      "windowStart" = CASE
        WHEN action_rate_limit."windowStart" < ${windowFloor} THEN ${now}
        ELSE action_rate_limit."windowStart"
      END
    RETURNING count, "windowStart"
  `;

  if (row.count <= limit) {
    return { ok: true, remaining: limit - row.count };
  }

  const resetsAt = row.windowStart.getTime() + windowMs;
  return {
    ok: false,
    retryAfterSeconds: Math.max(1, Math.ceil((resetsAt - now.getTime()) / 1000)),
  };
}

/**
 * A human sentence for a refusal. Server Actions return these to the form,
 * so they have to read like something a person wrote.
 */
export function retryMessage(seconds: number): string {
  if (seconds < 90) return `Too many attempts. Try again in about a minute.`;
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return `Too many attempts. Try again in about ${minutes} minutes.`;
  const hours = Math.ceil(minutes / 60);
  return `Too many attempts. Try again in about ${hours} hour${hours === 1 ? "" : "s"}.`;
}

/**
 * Best-effort client address, for limiting things a signed-out visitor can
 * do. Behind a proxy the socket address is the proxy, so the forwarded
 * header is the only signal available — and it is a *hint*, since a client
 * can send whatever it likes. Vercel overwrites it at the edge, which is
 * what makes it usable there; anywhere else, trust it accordingly.
 */
export async function clientIp(): Promise<string> {
  const head = await headers();
  const forwarded = head.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return head.get("x-real-ip") ?? "unknown";
}

/**
 * Drop windows that have long since closed. Called from the scheduled
 * sweep; nothing depends on it running, the rows are just dead weight.
 */
export async function pruneRateLimits(): Promise<number> {
  const longestWindow = Math.max(...Object.values(RULES).map((r) => r.windowMs));
  const cutoff = new Date(Date.now() - longestWindow * 2);
  const { count } = await db.actionRateLimit.deleteMany({
    where: { windowStart: { lt: cutoff } },
  });
  return count;
}
