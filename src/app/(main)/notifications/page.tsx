import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { markAllRead, openNotification } from "@/app/actions/notifications";
import { NotificationIcon } from "@/components/layout/notification-icon";
import { shortAgo } from "@/lib/format";
import { getAllNotifications } from "@/lib/notifications";
import { getSession } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Notifications",
  description: "Everything that has happened to your orders and listings.",
};

export default async function NotificationsPage() {
  const session = await getSession();
  if (!session) redirect("/sign-in?next=%2Fnotifications");

  const items = await getAllNotifications(session.user.id);
  const unread = items.filter((item) => item.readAt === null).length;

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-rule px-4 py-5 sm:px-6">
        <div>
          <h1 className="font-display text-title text-ink">Notifications</h1>
          <p className="mt-1 text-sm text-ink-soft">
            {unread > 0
              ? `${unread} unread of ${items.length}.`
              : "Everything here has been read."}
          </p>
        </div>
        {unread > 0 && (
          <form action={markAllRead}>
            <button
              type="submit"
              className="inline-flex items-center pressable border border-rule px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:border-rule-strong hover:bg-paper-sunk"
            >
              Mark all read
            </button>
          </form>
        )}
      </header>

      {items.length === 0 ? (
        <div className="px-4 py-16 text-center sm:px-6">
          <h2 className="font-display text-subtitle text-ink">Nothing yet</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-ink-soft">
            When somebody orders one of your listings, or a pickup you arranged
            moves along, it will appear here.
          </p>
        </div>
      ) : (
        <ul>
          {items.map((item) => {
            const isUnread = item.readAt === null;
            return (
              <li key={item.id} className="border-b border-rule last:border-b-0">
                <form action={openNotification}>
                  <input type="hidden" name="notificationId" value={item.id} />
                  <button
                    type="submit"
                    className={cn(
                      "flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-paper-sunk sm:px-6",
                      isUnread && "bg-paper-sunk",
                    )}
                  >
                    <NotificationIcon
                      type={item.type}
                      className={cn(
                        "mt-0.5 size-4 shrink-0",
                        isUnread ? "text-ink" : "text-ink-faint",
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-baseline gap-x-2">
                        <span
                          className={cn(
                            "text-sm",
                            isUnread ? "font-semibold text-ink" : "text-ink-soft",
                          )}
                        >
                          {item.title}
                        </span>
                        {isUnread && (
                          <span className="text-label uppercase tracking-wide text-ink-faint">
                            Unread
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-sm leading-snug text-ink-soft">
                        {item.body}
                      </span>
                    </span>
                    <span className="shrink-0 text-label text-ink-faint">
                      {shortAgo(item.createdAt)}
                    </span>
                  </button>
                </form>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
