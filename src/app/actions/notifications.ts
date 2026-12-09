"use server";

import { DEMO } from "@/lib/demo/mode";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { db } from "@/lib/db";
import { safeNext } from "@/lib/safe-redirect";
import { getSession } from "@/lib/session";

/**
 * Mark everything read.
 *
 * Scoped by `userId` in the `where`, like every other mutation here, so
 * there is no row belonging to anyone else for this to touch.
 */
export async function markAllRead(): Promise<void> {
  if (DEMO) return;
  const session = await getSession();
  if (!session) return;

  await db.notification.updateMany({
    where: { userId: session.user.id, readAt: null },
    data: { readAt: new Date() },
  });

  revalidatePath("/", "layout");
}

/**
 * Open one notification: mark it read, then go where it points.
 *
 * A form rather than a link, because following a link should not change
 * state — a prefetch or a crawler would mark things read by accident.
 *
 * The destination comes from the row, never from the submitted form. The
 * client sends an id and nothing else, so there is no field to tamper with,
 * and `safeNext` still runs on the stored value: these hrefs are written by
 * this codebase today, but an open redirect is a cheap thing to prevent and
 * an expensive thing to notice later.
 */
export async function openNotification(formData: FormData): Promise<void> {
  if (DEMO) return;
  const session = await getSession();
  if (!session) redirect("/sign-in");

  const parsed = z.string().min(1).max(40).safeParse(formData.get("notificationId"));
  if (!parsed.success) redirect("/notifications");

  const row = await db.notification.findFirst({
    where: { id: parsed.data, userId: session.user.id },
    select: { href: true },
  });
  if (!row) redirect("/notifications");

  await db.notification.updateMany({
    where: { id: parsed.data, userId: session.user.id, readAt: null },
    data: { readAt: new Date() },
  });

  revalidatePath("/", "layout");
  redirect(safeNext(row.href, "/notifications"));
}
