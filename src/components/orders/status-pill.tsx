import type { SubOrderStatus } from "@/generated/prisma/enums";

/**
 * Status is carried by a word, not only a colour. The wash tints are a second
 * signal for people who read them; the label is the first.
 */
const LOOK: Record<SubOrderStatus, { label: string; className: string }> = {
  PENDING: { label: "Waiting to meet", className: "border-stamp/30 bg-stamp-wash text-stamp" },
  CONFIRMED: { label: "Meeting agreed", className: "border-stamp/30 bg-stamp-wash text-stamp" },
  READY: { label: "Ready to collect", className: "border-stamp/30 bg-stamp-wash text-stamp" },
  COMPLETED: { label: "Collected", className: "border-rule-strong bg-paper-sunk text-ink-soft" },
  CANCELLED: { label: "Cancelled", className: "border-rule-strong bg-paper-sunk text-ink-faint" },
  EXPIRED: { label: "Ran out", className: "border-rule-strong bg-paper-sunk text-ink-faint" },
};

export function StatusPill({ status }: { status: SubOrderStatus }) {
  const look = LOOK[status];
  return (
    <span className={`inline-block border px-2 py-0.5 text-label font-medium ${look.className}`}>
      {look.label}
    </span>
  );
}

export const LIVE_STATUSES: SubOrderStatus[] = ["PENDING", "CONFIRMED", "READY"];
