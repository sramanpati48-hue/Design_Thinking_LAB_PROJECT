import type { Prisma } from "@/generated/prisma/client";
import { DEMO } from "@/lib/demo/mode";
import "server-only";

import { db } from "./db";
import { PANEL_SIZE } from "./notification-limits";

/**
 * Notifications.
 *
 * Rows have been written since checkout was built — an order placed, a
 * pickup confirmed, a reservation that lapsed — and until now nothing read
 * them back. They are the only way a seller learns that somebody wants their
 * calculator without refreshing the dashboard on the off-chance.
 *
 * Deliberately not real-time. A campus marketplace moves at the speed of
 * people walking to the library; a websocket would be a lot of machinery to
 * save someone a page load, and the header already re-renders on every
 * navigation.
 */

export { PANEL_SIZE, UNREAD_CAP } from "./notification-limits";

export const notificationSelect = {
  id: true,
  type: true,
  title: true,
  body: true,
  href: true,
  readAt: true,
  createdAt: true,
} as const;

export type NotificationRow = Prisma.NotificationGetPayload<{ select: typeof notificationSelect }>;

export async function getUnreadCount(userId: string): Promise<number> {
  if (DEMO) return 0;
  return db.notification.count({ where: { userId, readAt: null } });
}

export async function getRecentNotifications(userId: string) {
  if (DEMO) return [] as NotificationRow[];
  return db.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: PANEL_SIZE,
    select: notificationSelect,
  });
}

export async function getAllNotifications(userId: string) {
  if (DEMO) return [] as NotificationRow[];
  return db.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: notificationSelect,
  });
}

/**
 * Both reads and the count in one round trip, for the header. The header
 * renders on every single page, so it is the one place where an extra query
 * is worth avoiding.
 */
export async function getHeaderNotifications(userId: string) {
  if (DEMO) return { unread: 0, items: [] as NotificationRow[] };
  const [unread, items] = await Promise.all([
    getUnreadCount(userId),
    getRecentNotifications(userId),
  ]);
  return { unread, items };
}
