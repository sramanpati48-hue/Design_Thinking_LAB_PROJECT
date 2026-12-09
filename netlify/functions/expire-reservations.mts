/**
 * The hourly reservation sweep, as a Netlify scheduled function.
 *
 * Netlify has no equivalent of vercel.json's `crons`, so the schedule is
 * declared by the function itself. The work lives in /api/cron/expire — the
 * same endpoint Vercel Cron would call — and this only triggers it, so the
 * two hosts cannot drift apart.
 *
 * CRON_SECRET must be set in the Netlify site's environment. Without it the
 * endpoint returns 401 in production, which is the intended behaviour: the
 * sweep writes to every live reservation in the system.
 */
export default async () => {
  /* A demonstration build holds its reservations in the visitor's own
     cookie, where no server-side sweep can reach them — and they lapse on
     their own when the cookie expires. Nothing to do. */
  if (
    process.env.NEXT_PUBLIC_DEMO_MODE === "true" ||
    process.env.DEMO_MODE === "true"
  ) {
    return new Response("demo build: no reservations to sweep", { status: 200 });
  }

  const base = process.env.URL ?? process.env.DEPLOY_URL;
  if (!base) {
    console.error("No site URL in the environment; skipping the sweep.");
    return new Response("missing site URL", { status: 500 });
  }

  const response = await fetch(`${base}/api/cron/expire`, {
    headers: { authorization: `Bearer ${process.env.CRON_SECRET ?? ""}` },
  });

  const body = await response.text();
  if (!response.ok) {
    console.error(`Sweep failed: ${response.status} ${body}`);
    return new Response(body, { status: response.status });
  }

  console.log(`Sweep: ${body}`);
  return new Response(body, { status: 200 });
};

export const config = { schedule: "@hourly" };
