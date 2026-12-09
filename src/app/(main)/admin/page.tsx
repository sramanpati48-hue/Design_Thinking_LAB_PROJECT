import type { Metadata } from "next";
import Link from "next/link";

import { actionReport, dismissReport, restoreListing } from "@/app/actions/admin";
import { Thumb } from "@/components/listing/thumb";
import { formatRupees, shortAgo } from "@/lib/format";
import { getModerationCounts, getOpenReports, getRemovedListings } from "@/lib/moderation";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = {
  title: "Moderation",
  description: "Reported listings awaiting a decision.",
};

const REASON_WORD: Record<string, string> = {
  PROHIBITED_ITEM: "Not allowed on campus",
  MISLEADING: "Description does not match",
  SCAM: "Looks like a scam",
  SPAM: "Spam or duplicate",
  OFFENSIVE: "Offensive content",
  OTHER: "Something else",
};

export default async function AdminPage() {
  await requireAdmin();

  const [groups, counts, removed] = await Promise.all([
    getOpenReports(),
    getModerationCounts(),
    getRemovedListings(),
  ]);

  return (
    <div>
      <header className="border-b border-rule px-4 py-5 sm:px-6">
        <h1 className="font-display text-title text-ink">Moderation</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Reports are grouped by listing — several students flagging the same
          thing is one decision, not several.
        </p>
        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-label text-ink-soft">
          <div className="flex gap-1.5">
            <dt>Waiting</dt>
            <dd className="font-semibold text-ink" data-numeric>{counts.open}</dd>
          </div>
          <div className="flex gap-1.5">
            <dt>Upheld</dt>
            <dd className="font-semibold text-ink" data-numeric>{counts.actioned}</dd>
          </div>
          <div className="flex gap-1.5">
            <dt>Dismissed</dt>
            <dd className="font-semibold text-ink" data-numeric>{counts.dismissed}</dd>
          </div>
        </dl>
        <p className="mt-3 text-label text-ink-faint">
          <Link href="/admin/audit" className="underline underline-offset-2 hover:text-ink">
            Audit trail
          </Link>
        </p>
      </header>

      {groups.length === 0 ? (
        <div className="px-4 py-16 text-center sm:px-6">
          <h2 className="font-display text-subtitle text-ink">Nothing waiting</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-ink-soft">
            No listing has been reported. This page fills up on its own.
          </p>
        </div>
      ) : (
        <ul>
          {groups.map(({ product, reports }) => (
            <li key={product.id} className="border-b border-rule px-4 py-5 sm:px-6">
              <div className="flex flex-wrap items-start gap-4">
                <Thumb
                  src={product.images[0]?.url}
                  alt={product.title}
                  size="size-16"
                  className="shrink-0"
                />

                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-semibold text-ink">
                    <Link
                      href={`/listing/${product.slug}`}
                      className="underline-offset-2 hover:underline"
                    >
                      {product.title}
                    </Link>
                  </h2>
                  <p className="mt-0.5 text-label text-ink-soft">
                    {product.seller.name} · {product.seller.rollNumber} ·{" "}
                    <span data-numeric>{formatRupees(product.priceInPaise)}</span> ·{" "}
                    {product.status}
                  </p>

                  <ul className="mt-3 space-y-2">
                    {reports.map((report) => (
                      <li key={report.id} className="border-l-2 border-rule pl-3">
                        <p className="text-sm text-ink">
                          {REASON_WORD[report.reason] ?? report.reason}
                        </p>
                        {report.detail && (
                          <p className="mt-0.5 text-sm leading-snug text-ink-soft">
                            “{report.detail}”
                          </p>
                        )}
                        <p className="mt-0.5 text-label text-ink-faint">
                          {report.reporter.name} · {shortAgo(report.createdAt)}
                        </p>
                        <form action={dismissReport} className="mt-1">
                          <input type="hidden" name="reportId" value={report.id} />
                          <button
                            type="submit"
                            aria-label={`Dismiss this report on ${product.title}`}
                            className="rounded-sm text-label text-ink-faint underline-offset-2 transition-colors hover:text-ink hover:underline"
                          >
                            Dismiss
                          </button>
                        </form>
                      </li>
                    ))}
                  </ul>
                </div>

                <form action={actionReport} className="shrink-0">
                  <input type="hidden" name="reportId" value={reports[0].id} />
                  <button
                    type="submit"
                    aria-label={`Take it down — ${product.title}, closing ${reports.length} report${reports.length === 1 ? "" : "s"}`}
                    className="inline-flex items-center border border-marigold bg-marigold-wash px-3 py-2 text-sm font-semibold text-marigold-deep transition-colors hover:bg-marigold hover:text-primary-foreground"
                  >
                    Take it down
                  </button>
                  {product.status === "RESERVED" && (
                    <p className="mt-1.5 max-w-[18ch] text-label text-ink-faint">
                      Reserved — the reports close but the listing stays until
                      the pickup is cancelled.
                    </p>
                  )}
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}

      {removed.length > 0 && (
        <section className="border-t border-rule px-4 py-5 sm:px-6">
          <h2 className="text-h3 font-semibold text-ink">Taken down</h2>
          <p className="mt-1 text-label text-ink-soft">
            Put one back if it was removed in error.
          </p>
          <ul className="mt-3 divide-y divide-rule overflow-hidden rounded-[var(--radius)] border border-rule">
            {removed.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm text-ink">{item.title}</p>
                  <p className="text-label text-ink-faint">
                    {item.seller.name} · {shortAgo(item.updatedAt)}
                  </p>
                </div>
                <form action={restoreListing}>
                  <input type="hidden" name="productId" value={item.id} />
                  <button
                    type="submit"
                    /* The visible words have to lead, or the accessible name no
                       longer contains them — WCAG 2.5.3, and a speech-input user
                       saying "put it back" matches nothing. */
                    aria-label={`Put it back — ${item.title}`}
                    className="rounded-sm border border-rule-strong px-2 py-1 text-label text-ink transition-colors hover:bg-paper-sunk"
                  >
                    Put it back
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
