"use client";

import { useActionState } from "react";
import { Flag } from "lucide-react";

import { fileReport } from "@/app/actions/report";
import { REPORT_IDLE } from "@/lib/action-state";

/**
 * Report a listing.
 *
 * A native `<details>` disclosure rather than a modal. A dialog here would
 * need a focus trap, an initial focus target, Escape handling and focus
 * restoration on close — all of which `<details>` gets right already, by
 * being a browser feature rather than an imitation of one. Nothing about
 * reporting a listing needs the page behind it to be inert.
 */
const REASONS = [
  { value: "PROHIBITED_ITEM", label: "Not allowed on campus (alcohol, exam material, medicines)" },
  { value: "MISLEADING", label: "The description does not match the item" },
  { value: "SCAM", label: "Looks like a scam" },
  { value: "SPAM", label: "Spam or a duplicate listing" },
  { value: "OFFENSIVE", label: "Offensive content" },
  { value: "OTHER", label: "Something else" },
];

export function ReportListing({ productId }: { productId: string }) {
  const [state, action, pending] = useActionState(fileReport, REPORT_IDLE);

  if (state.status === "done") {
    return (
      <p className="mt-6 border-t border-rule pt-4 text-label text-ink-soft" role="status">
        {state.message}
      </p>
    );
  }

  return (
    <details className="group mt-6 border-t border-rule pt-4">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-sm text-label text-ink-faint transition-colors hover:text-ink">
        <Flag aria-hidden className="size-3.5" />
        Report this listing
      </summary>

      <form action={action} className="mt-3 max-w-md rounded-[var(--radius)] border border-rule bg-paper-sunk/40 p-3">
        <input type="hidden" name="productId" value={productId} />

        <label htmlFor="report-reason" className="block text-label font-medium text-ink">
          What is wrong with it?
        </label>
        <select
          id="report-reason"
          name="reason"
          required
          defaultValue=""
          className="mt-1 h-9 w-full control border border-rule bg-paper-raised px-2 text-sm text-ink"
        >
          <option value="" disabled>
            Choose…
          </option>
          {REASONS.map((reason) => (
            <option key={reason.value} value={reason.value}>
              {reason.label}
            </option>
          ))}
        </select>

        <label htmlFor="report-detail" className="mt-3 block text-label font-medium text-ink">
          Anything else? <span className="font-normal text-ink-faint">Optional</span>
        </label>
        <textarea
          id="report-detail"
          name="detail"
          rows={3}
          maxLength={600}
          className="mt-1 w-full control border border-rule bg-paper-raised px-2 py-1.5 text-sm text-ink"
        />

        {state.status === "error" && (
          <p className="mt-2 text-label text-alert" role="alert">
            {state.message}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="mt-3 inline-flex h-9 items-center pressable border border-rule-strong px-3 text-sm font-medium text-ink transition-colors hover:bg-paper-sunk disabled:cursor-default disabled:text-ink-faint"
        >
          {pending ? "Sending…" : "Send report"}
        </button>
        <p className="mt-2 text-label text-ink-faint">
          Goes to the campus admin. The seller is not told who reported them.
        </p>
      </form>
    </details>
  );
}
