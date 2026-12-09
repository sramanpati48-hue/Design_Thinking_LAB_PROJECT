"use server";

import { DEMO } from "@/lib/demo/mode";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { db } from "@/lib/db";
import { consume, retryMessage } from "@/lib/rate-limit";
import { getSession } from "@/lib/session";
import type { ReportState } from "@/lib/action-state";

const REASONS = [
  "PROHIBITED_ITEM",
  "MISLEADING",
  "SPAM",
  "OFFENSIVE",
  "SCAM",
  "OTHER",
] as const;

const schema = z.object({
  productId: z.string().min(1).max(40),
  reason: z.enum(REASONS, { error: "Pick a reason." }),
  detail: z.string().trim().max(600).optional(),
});

/**
 * Report a listing.
 *
 * The unique constraint `(productId, reporterId)` is what stops one student
 * filing the same complaint fifty times, and it is enforced by the database
 * rather than by a check-then-insert, which two concurrent submissions
 * would walk straight through.
 *
 * A duplicate is answered with the same message as a success. The report
 * already exists, so from the reporter's point of view nothing is wrong,
 * and saying "you already reported this" tells anyone who cares exactly
 * which listings they have flagged on a shared machine.
 */
export async function fileReport(
  _previous: ReportState,
  formData: FormData,
): Promise<ReportState> {
  if (DEMO) {
    return { status: "error", message: "Reporting is off in the demo build." };
  }

  const session = await getSession();
  if (!session) {
    return { status: "error", message: "Sign in to report a listing." };
  }

  const parsed = schema.safeParse({
    productId: String(formData.get("productId") ?? ""),
    reason: String(formData.get("reason") ?? ""),
    detail: String(formData.get("detail") ?? "") || undefined,
  });
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0].message };
  }

  const quota = await consume("fileReport", session.user.id);
  if (!quota.ok) {
    return { status: "error", message: retryMessage(quota.retryAfterSeconds) };
  }

  const product = await db.product.findUnique({
    where: { id: parsed.data.productId },
    select: { id: true, sellerId: true },
  });
  if (!product) {
    return { status: "error", message: "That listing no longer exists." };
  }
  if (product.sellerId === session.user.id) {
    return { status: "error", message: "This is your own listing. Take it down instead." };
  }

  try {
    await db.report.create({
      data: {
        productId: product.id,
        reporterId: session.user.id,
        reason: parsed.data.reason,
        detail: parsed.data.detail,
      },
    });
  } catch (error) {
    /* P2002 is the unique constraint: already reported by this student. */
    if (!(typeof error === "object" && error !== null && "code" in error && error.code === "P2002")) {
      throw error;
    }
  }

  revalidatePath("/admin");
  return {
    status: "done",
    message: "Thanks — someone will look at this listing.",
  };
}
