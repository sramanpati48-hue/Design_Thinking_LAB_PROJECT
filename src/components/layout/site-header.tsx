import Link from "next/link";
import { Plus, Search, ShoppingBag } from "lucide-react";
import { db } from "@/lib/db";
import { getHeaderNotifications } from "@/lib/notifications";
import { getSession } from "@/lib/session";
import { DEMO } from "@/lib/demo/mode";
import { demoCart } from "@/lib/demo/state";
import { Brand } from "./brand";
import { NavLink } from "./nav-link";
import { AccountMenu } from "./account-menu";
import { NotificationBell } from "./notification-bell";
import { ThemeToggle } from "./theme-toggle";
import { HeaderRuleDraw } from "./header-rule-draw";

export async function SiteHeader() {
  const session = await getSession();
  /* One round trip rather than three: the header renders on every page in
     the application, so it is the one place where an extra query costs
     something real. */
  /* The demo cart lives in the visitor's cookie, and nothing in a demo
     build generates a notification, so the bell is left off rather than
     shown permanently empty. */
  const [cartCount, notifications] = DEMO
    ? [(await demoCart()).lines.length, null]
    : session
      ? await Promise.all([
          db.cartItem.count({ where: { userId: session.user.id } }),
          getHeaderNotifications(session.user.id),
        ])
      : [0, null];

  return (
    <header
      /* The shadow is on a pseudo-element rather than on the header: a
         box-shadow here would also fall across the sheet's own border and
         darken the frame. */
      className="relative border-b border-rule after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-3 after:bg-gradient-to-b after:from-[color-mix(in_oklab,var(--ink)_5%,transparent)] after:to-transparent"
    >
      <HeaderRuleDraw />
      <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Brand />

        <nav aria-label="Main" className="flex items-center gap-3 sm:gap-5">
          <NavLink href="/browse">
            <Search className="size-4" aria-hidden />
            <span className="max-sm:sr-only">Browse</span>
          </NavLink>

          {/* Shown in a demo build too. Submitting the form fails there and
              says why, but the listing flow is half of what this application
              is, and hiding it leaves a marketplace you can only buy from. */}
          <NavLink href="/sell">
            <Plus className="size-4" aria-hidden />
            <span className="max-sm:sr-only">Sell</span>
          </NavLink>

          <NavLink href="/cart">
            <span className="relative">
              <ShoppingBag className="size-4" aria-hidden />
              {cartCount > 0 && (
                <span
                  className="absolute -right-2 -top-1.5 grid min-w-4 place-items-center rounded-full bg-ink px-1 text-[0.625rem] font-semibold leading-4 text-paper-raised"
                  data-numeric
                >
                  {cartCount}
                </span>
              )}
            </span>
            <span className="max-sm:sr-only">Cart</span>
          </NavLink>

          {session && notifications && (
            <NotificationBell unread={notifications.unread} items={notifications.items} />
          )}

          <ThemeToggle />

          {session ? (
            <AccountMenu
              name={session.user.name}
              rollNumber={session.user.rollNumber}
              department={session.user.department}
              isAdmin={session.user.role === "ADMIN"}
            />
          ) : (
            <Link
              href="/sign-in"
              className="rounded-sm border border-rule px-2.5 py-1 text-sm font-medium text-ink transition-colors hover:border-rule-strong hover:bg-paper-sunk"
            >
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
