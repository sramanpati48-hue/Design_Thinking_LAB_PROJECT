import type { Metadata } from "next";
import Link from "next/link";

import { shortAgo } from "@/lib/format";
import { getAuditTrail } from "@/lib/moderation";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = {
  title: "Audit trail",
  description: "Every privileged action, and who took it.",
};

const ACTION_WORD: Record<string, string> = {
  "report.actioned": "upheld a report and took a listing down",
  "report.dismissed": "dismissed a report",
  "listing.removed_by_admin": "removed a listing",
  "listing.restored_by_admin": "put a listing back up",
  "user.banned": "banned an account",
  "user.unbanned": "lifted a ban",
};

export default async function AuditPage() {
  await requireAdmin();
  const entries = await getAuditTrail();

  return (
    <div>
      <header className="border-b border-rule px-4 py-5 sm:px-6">
        <h1 className="font-display text-title text-ink">Audit trail</h1>
        <p className="mt-1 max-w-[70ch] text-sm text-ink-soft">
          Append-only. Nothing in CampusCart edits or deletes these rows — a
          listing that disappeared can always be traced to the admin who
          removed it and the report that prompted it.
        </p>
        <p className="mt-3 text-label text-ink-faint">
          <Link href="/admin" className="underline underline-offset-2 hover:text-ink">
            Back to moderation
          </Link>
        </p>
      </header>

      {entries.length === 0 ? (
        <div className="px-4 py-16 text-center sm:px-6">
          <h2 className="font-display text-subtitle text-ink">Nothing recorded yet</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-ink-soft">
            No privileged action has been taken on this installation.
          </p>
        </div>
      ) : (
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">
            Privileged actions, most recent first
          </caption>
          <thead>
            <tr className="border-b border-rule text-left">
              <th scope="col" className="px-4 py-2 text-label font-semibold uppercase tracking-wide text-ink-soft sm:px-6">
                When
              </th>
              <th scope="col" className="px-4 py-2 text-label font-semibold uppercase tracking-wide text-ink-soft">
                Who
              </th>
              <th scope="col" className="px-4 py-2 text-label font-semibold uppercase tracking-wide text-ink-soft">
                What
              </th>
              <th scope="col" className="px-4 py-2 text-label font-semibold uppercase tracking-wide text-ink-soft sm:px-6">
                On
              </th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.id} className="border-b border-rule last:border-b-0 align-top">
                <td className="whitespace-nowrap px-4 py-2.5 text-ink-faint sm:px-6">
                  {shortAgo(entry.createdAt)}
                </td>
                <td className="px-4 py-2.5 text-ink">
                  {/* SetNull on delete, so a removed admin leaves the record
                      intact rather than erasing what they did. */}
                  {entry.actor ? entry.actor.name : <span className="text-ink-faint">deleted account</span>}
                </td>
                <td className="px-4 py-2.5 text-ink-soft">
                  {ACTION_WORD[entry.action] ?? entry.action}
                </td>
                <td className="px-4 py-2.5 font-mono text-label text-ink-faint sm:px-6">
                  {entry.entity}/{entry.entityId}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
