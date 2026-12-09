"use client";

import Link from "next/link";
import { Bell } from "lucide-react";

import { markAllRead, openNotification } from "@/app/actions/notifications";
import { shortAgo } from "@/lib/format";
import type { NotificationRow } from "@/lib/notifications";
import { UNREAD_CAP } from "@/lib/notification-limits";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NotificationIcon } from "./notification-icon";

/**
 * The header bell.
 *
 * Unread is carried by weight and a filled rule, not by colour alone — the
 * panel has to be readable to someone who cannot tell the two tones apart,
 * and DESIGN.md reserves marigold for selection and intent, which an unread
 * flag is neither.
 */
export function NotificationBell({
  unread,
  items,
}: {
  unread: number;
  items: NotificationRow[];
}) {
  const capped = unread > UNREAD_CAP ? `${UNREAD_CAP}+` : String(unread);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="relative rounded-sm p-1 text-ink-soft transition-colors hover:text-ink"
        /* The count leads the name because it is the only visible text, so
           it is what a speech-input user will say. */
        aria-label={
          unread === 0
            ? "Notifications, none unread"
            : unread === 1
              ? "1 unread notification"
              : `${capped} unread notifications`
        }
      >
        <Bell className="size-4" aria-hidden />
        {unread > 0 && (
          <span
            aria-hidden
            className="absolute -right-1 -top-0.5 grid min-w-4 place-items-center rounded-full bg-ink px-1 text-[0.625rem] font-semibold leading-4 text-paper-raised"
            data-numeric
          >
            {capped}
          </span>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b border-rule px-3 py-2">
          <span className="text-label font-semibold uppercase tracking-wide text-ink-soft">
            Notifications
          </span>
          {unread > 0 && (
            <form action={markAllRead}>
              <button
                type="submit"
                className="rounded-sm text-label text-ink-soft underline-offset-2 transition-colors hover:text-ink hover:underline"
              >
                Mark all read
              </button>
            </form>
          )}
        </div>

        {items.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-ink-soft">
            Nothing yet. Orders and pickups will show up here.
          </p>
        ) : (
          <ul className="max-h-96 overflow-y-auto">
            {items.map((item) => {
              const isUnread = item.readAt === null;
              return (
                <li key={item.id} className="border-b border-rule last:border-b-0">
                  <DropdownMenuItem asChild className="rounded-none p-0">
                    <form action={openNotification}>
                      <input type="hidden" name="notificationId" value={item.id} />
                      <button
                        type="submit"
                        className={cn(
                          "flex w-full items-start gap-2.5 px-3 py-2.5 text-left",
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
                          <span
                            className={cn(
                              "block text-sm leading-snug",
                              isUnread ? "font-semibold text-ink" : "text-ink-soft",
                            )}
                          >
                            {item.title}
                          </span>
                          <span className="mt-0.5 block truncate text-label text-ink-faint">
                            {item.body}
                          </span>
                        </span>
                        <span className="shrink-0 text-label text-ink-faint">
                          {shortAgo(item.createdAt)}
                        </span>
                      </button>
                    </form>
                  </DropdownMenuItem>
                </li>
              );
            })}
          </ul>
        )}

        <DropdownMenuSeparator className="my-0" />
        <DropdownMenuItem asChild className="rounded-none justify-center py-2">
          <Link href="/notifications" className="text-sm font-medium text-ink">
            See all
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
