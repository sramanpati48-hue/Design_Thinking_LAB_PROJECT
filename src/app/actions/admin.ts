"use server";

import { DEMO } from "@/lib/demo/mode";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { recordAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

const reportAction = z.object({
  reportId: z.string().min(1).max(40),
  note: z.string().trim().max(300).optional(),
});

/**
 * Uphold a report: take the listing down and close every open report
 * against it.
 *
 * The listing is set to REMOVED, never deleted. `OrderItem.product` is
 * `onDelete: Restrict`, so a sold item cannot be deleted at all — but more
 * to the point, a removed listing has to stay readable for the audit trail
 * and for anyone who ordered it before it was pulled.
 *
 * The change, the notifications and the audit entry are one transaction. A
 * takedown that commits without its log entry is precisely the case the log
 * exists to explain.
 */
export async function actionReport(formData: FormData): Promise<void> {
  if (DEMO) return;
  const session = await requireAdmin();

  const parsed = reportAction.safeParse({
    reportId: String(formData.get("reportId") ?? ""),
    note: String(formData.get("note") ?? "") || undefined,
  });
  if (!parsed.success) return;

  const report = await db.report.findUnique({
    where: { id: parsed.data.reportId },
    select: {
      id: true,
      reason: true,
      status: true,
      product: { select: { id: true, title: true, sellerId: true, status: true } },
    },
  });
  if (!report || report.status !== "OPEN") return;

  await db.$transaction(async (tx) => {
    /* A RESERVED listing has a buyer on their way to meet someone. Taking
       it down here would strand them silently; the reservation has to be
       cancelled first, which is a separate, deliberate act. */
    if (report.product.status !== "RESERVED") {
      await tx.product.update({
        where: { id: report.product.id },
        data: { status: "REMOVED" },
      });
    }

    /* Close every open report on this listing, not just the one clicked.
       Three students reporting the same thing is one decision, not three. */
    const { count } = await tx.report.updateMany({
      where: { productId: report.product.id, status: "OPEN" },
      data: { status: "ACTIONED", resolvedAt: new Date(), resolvedById: session.user.id },
    });

    await tx.notification.create({
      data: {
        userId: report.product.sellerId,
        type: "LISTING_REMOVED",
        title: "A listing was taken down",
        body: `"${report.product.title}" was removed after a report. Reply to the campus admin if you think this is wrong.`,
        href: "/listings",
      },
    });

    await recordAudit(tx, {
      action: "report.actioned",
      entity: "product",
      entityId: report.product.id,
      actorId: session.user.id,
      meta: {
        reportId: report.id,
        reason: report.reason,
        reportsClosed: count,
        note: parsed.data.note ?? null,
        listingWasReserved: report.product.status === "RESERVED",
      },
    });
  });

  revalidatePath("/", "layout");
}

/**
 * Dismiss a report. The listing stays up and the seller is told nothing —
 * there is no reason to inform someone that an accusation was made and
 * rejected.
 */
export async function dismissReport(formData: FormData): Promise<void> {
  if (DEMO) return;
  const session = await requireAdmin();

  const parsed = reportAction.safeParse({
    reportId: String(formData.get("reportId") ?? ""),
    note: String(formData.get("note") ?? "") || undefined,
  });
  if (!parsed.success) return;

  await db.$transaction(async (tx) => {
    const { count } = await tx.report.updateMany({
      where: { id: parsed.data.reportId, status: "OPEN" },
      data: { status: "DISMISSED", resolvedAt: new Date(), resolvedById: session.user.id },
    });
    if (count === 0) return;

    await recordAudit(tx, {
      action: "report.dismissed",
      entity: "report",
      entityId: parsed.data.reportId,
      actorId: session.user.id,
      meta: { note: parsed.data.note ?? null },
    });
  });

  revalidatePath("/admin");
}

/**
 * Put back a listing an admin removed. The counterpart to a takedown, so a
 * mistake is recoverable without a database console.
 */
export async function restoreListing(formData: FormData): Promise<void> {
  if (DEMO) return;
  const session = await requireAdmin();

  const id = z.string().min(1).max(40).safeParse(formData.get("productId"));
  if (!id.success) return;

  await db.$transaction(async (tx) => {
    const { count } = await tx.product.updateMany({
      where: { id: id.data, status: "REMOVED" },
      data: { status: "ACTIVE" },
    });
    if (count === 0) return;

    await recordAudit(tx, {
      action: "listing.restored_by_admin",
      entity: "product",
      entityId: id.data,
      actorId: session.user.id,
    });
  });

  revalidatePath("/", "layout");
}
