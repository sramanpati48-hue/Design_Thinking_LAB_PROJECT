import type { ProductStatus } from "@/generated/prisma/enums";

/**
 * The rubber stamp. Violet carries the status, but the word carries it too —
 * colour never means anything on its own here.
 */
const LABELS: Partial<Record<ProductStatus, string>> = {
  RESERVED: "Reserved",
  SOLD: "Sold",
};

export function StatusChip({ status }: { status: ProductStatus }) {
  const label = LABELS[status];
  if (!label) return null;

  return (
    <span className="stamp-chip absolute left-2 top-2 bg-paper-raised/95 backdrop-blur-[1px]">
      {label}
    </span>
  );
}
