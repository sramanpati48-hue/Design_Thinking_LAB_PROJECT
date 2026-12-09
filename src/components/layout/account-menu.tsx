"use client";

import Link from "next/link";
import { ChevronDown, LayoutGrid, LogOut, Package, ShieldCheck, Tag } from "lucide-react";
import { signOutAction } from "@/app/actions/auth";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function AccountMenu({
  name,
  rollNumber,
  department,
  isAdmin = false,
}: {
  name: string;
  rollNumber: string;
  department: string;
  isAdmin?: boolean;
}) {
  /* Initials rather than an avatar image: nobody uploads a profile photo for
     a marketplace they use twice a semester, so the fallback is the design. */
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex items-center gap-1 rounded-sm py-1 pl-1 pr-0.5 text-ink-soft transition-colors hover:text-ink"
        /* The name starts with the initials on purpose: they are the only
           thing visible, so they are what a speech-input user will say. */
        aria-label={`${initials} — your account`}
      >
        <span
          aria-hidden
          className="grid size-7 place-items-center rounded-full border border-rule bg-paper-sunk text-label font-semibold text-ink"
        >
          {initials}
        </span>
        <ChevronDown className="size-3.5" aria-hidden />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="pb-2">
          <span className="block text-sm font-semibold text-ink">{name}</span>
          <span className="mt-0.5 block font-mono text-label text-ink-faint" data-numeric>
            {rollNumber} · {department}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/listings">
            <Tag aria-hidden />
            Your listings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/orders">
            <Package aria-hidden />
            Your orders
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/dashboard">
            <LayoutGrid aria-hidden />
            Seller dashboard
          </Link>
        </DropdownMenuItem>
        {/* Hiding this is a convenience, not a control: `/admin` calls
            `requireAdmin()` and 404s for everyone else. */}
        {isAdmin && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/admin">
                <ShieldCheck aria-hidden />
                Moderation
              </Link>
            </DropdownMenuItem>
          </>
        )}

        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <form action={signOutAction}>
            <button type="submit" className="flex w-full items-center gap-2">
              <LogOut aria-hidden />
              Sign out
            </button>
          </form>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
