/**
 * The rate limiter.
 *
 * Two things matter. The limit must actually stop the (n+1)th request, and
 * it must stop it under concurrency — a read-then-write limiter lets ten
 * simultaneous requests all read the same count and all decide they are
 * fine, which is exactly the shape of traffic a limiter exists for.
 *
 *   npx tsx --conditions=react-server scripts/rate-limit-test.ts
 */
import { db } from "../src/lib/db";
import { RULES, consume, pruneRateLimits, retryMessage } from "../src/lib/rate-limit";

function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  PASS" : "  FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) process.exitCode = 1;
}

const SUBJECT = "rate-limit-test-subject";

async function clear() {
  await db.actionRateLimit.deleteMany({ where: { key: { contains: SUBJECT } } });
}

async function main() {
  await clear();
  const { limit } = RULES.createListing;
  console.log(`\nRate limiter: createListing allows ${limit} per hour\n`);

  // ── Sequential ─────────────────────────────────────────────────────────
  const results = [];
  for (let i = 0; i < limit; i += 1) results.push(await consume("createListing", SUBJECT));
  check(`the first ${limit} are allowed`, results.every((r) => r.ok));
  const last = results.at(-1);
  check("remaining counts down to zero", last?.ok === true && last.remaining === 0);

  const overflow = await consume("createListing", SUBJECT);
  check(`number ${limit + 1} is refused`, !overflow.ok);
  check(
    "and says when to come back",
    !overflow.ok && overflow.retryAfterSeconds > 0 && overflow.retryAfterSeconds <= 3600,
    !overflow.ok ? `${overflow.retryAfterSeconds}s` : "",
  );
  check(
    "the message reads like a person wrote it",
    retryMessage(3500) === "Too many attempts. Try again in about 59 minutes.",
    retryMessage(3500),
  );

  // ── Concurrency ────────────────────────────────────────────────────────
  // The real test. A read-then-write limiter passes every one of these.
  await clear();
  const burst = await Promise.all(
    Array.from({ length: limit + 6 }, () => consume("createListing", SUBJECT)),
  );
  const allowed = burst.filter((r) => r.ok).length;
  check(
    `a simultaneous burst of ${limit + 6} lets exactly ${limit} through`,
    allowed === limit,
    `${allowed} allowed`,
  );

  // ── Isolation ──────────────────────────────────────────────────────────
  const other = await consume("createListing", `${SUBJECT}-someone-else`);
  check("another person is unaffected", other.ok);

  const otherRule = await consume("fileReport", SUBJECT);
  check("a different rule has its own budget", otherRule.ok);

  // ── Window reset ───────────────────────────────────────────────────────
  await db.actionRateLimit.updateMany({
    where: { key: `createListing:${SUBJECT}` },
    data: { windowStart: new Date(Date.now() - RULES.createListing.windowMs - 1000) },
  });
  const afterWindow = await consume("createListing", SUBJECT);
  check(
    "a fresh window starts clean",
    afterWindow.ok && afterWindow.remaining === limit - 1,
  );

  // ── Housekeeping ───────────────────────────────────────────────────────
  await db.actionRateLimit.updateMany({
    where: { key: { contains: SUBJECT } },
    data: { windowStart: new Date(Date.now() - 365 * 24 * 3600 * 1000) },
  });
  const pruned = await pruneRateLimits();
  check("the sweep drops closed windows", pruned >= 1, `${pruned} removed`);

  await clear();
  console.log("\n  cleaned up\n");
  await db.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await db.$disconnect();
  process.exit(1);
});
