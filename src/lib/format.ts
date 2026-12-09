import type { Condition } from "@/generated/prisma/enums";

/**
 * Money is stored as integer paise and written as whole rupees. A second-hand
 * market does not price in paise, so the decimals are noise — but the
 * database keeps them, because arithmetic on floats is how marketplaces lose
 * money. See DESIGN.md on prices.
 */
export function formatRupees(paise: number): string {
  const rupees = Math.round(paise / 100);
  return `₹${rupees.toLocaleString("en-IN")}`;
}

/** Percentage off the seller's stated retail price, or null if not worth saying. */
export function discountPercent(priceInPaise: number, mrpInPaise: number | null): number | null {
  if (!mrpInPaise || mrpInPaise <= priceInPaise) return null;
  const pct = Math.round(((mrpInPaise - priceInPaise) / mrpInPaise) * 100);
  return pct >= 5 ? pct : null;
}

const CONDITION_LABELS: Record<Condition, string> = {
  NEW: "Unused",
  LIKE_NEW: "Like new",
  GOOD: "Good",
  FAIR: "Fair",
  POOR: "Rough",
};

/**
 * Written as a student would describe it. "NEW" on a second-hand listing means
 * bought and never used, so "Unused" is the honest word.
 */
export function conditionLabel(condition: Condition): string {
  return CONDITION_LABELS[condition];
}

const CONDITION_NOTES: Record<Condition, string> = {
  NEW: "Bought and never used",
  LIKE_NEW: "Barely used, no marks",
  GOOD: "Used, some wear",
  FAIR: "Works, visible wear",
  POOR: "Worn but usable",
};

export function conditionNote(condition: Condition): string {
  return CONDITION_NOTES[condition];
}

/** "today", "yesterday", "4 days ago", then a date. */
export function listedAgo(date: Date, now: Date = new Date()): string {
  const days = Math.floor((now.getTime() - date.getTime()) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

/**
 * The batch prefix of a roll number — "21BCS4077" becomes "21BCS". Enough to
 * tell a buyer which year and branch they are dealing with, without
 * publishing the full identifier on a listing card.
 */
export function rollPrefix(rollNumber: string): string {
  const match = /^([0-9]{2}[A-Z]{2,4})/.exec(rollNumber);
  return match?.[1] ?? rollNumber.slice(0, 5);
}

/** "in 2 days", "in 5 hours", "any minute now", "expired" — for reservations. */
export function timeUntil(date: Date): string {
  const ms = date.getTime() - Date.now();
  if (ms <= 0) return "expired";

  const hours = Math.floor(ms / 3_600_000);
  if (hours >= 24) {
    const days = Math.round(hours / 24);
    return `in ${days} day${days === 1 ? "" : "s"}`;
  }
  if (hours >= 1) return `in ${hours} hour${hours === 1 ? "" : "s"}`;

  const minutes = Math.floor(ms / 60_000);
  if (minutes >= 2) return `in ${minutes} minutes`;
  return "any minute now";
}

/**
 * A UPI deep link that opens the buyer's own payment app with the seller's
 * details filled in.
 *
 * This is the whole payment system, and deliberately so: the money goes from
 * the buyer's bank to the seller's, and CampusCart is not in the path. The
 * RBI's Master Direction on Payment Aggregators makes collecting from a buyer
 * and settling to a seller a licensed activity with per-seller KYC, which a
 * student marketplace cannot do and should not try to.
 */
export function upiLink(opts: {
  vpa: string;
  payeeName: string;
  amountInPaise: number;
  reference: string;
}): string {
  const params = new URLSearchParams({
    pa: opts.vpa,
    pn: opts.payeeName,
    am: (opts.amountInPaise / 100).toFixed(2),
    cu: "INR",
    tn: `CampusCart ${opts.reference}`,
  });
  return `upi://pay?${params.toString()}`;
}

/**
 * Coarse relative time for notifications. `listedAgo` works in whole days,
 * which is right for a listing and useless for something that happened
 * eleven minutes ago.
 */
export function shortAgo(date: Date, now: Date = new Date()): string {
  const seconds = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
