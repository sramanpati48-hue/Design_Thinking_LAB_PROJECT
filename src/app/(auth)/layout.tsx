import Link from "next/link";
import { SheetFrame } from "@/components/layout/sheet-frame";

/**
 * Auth gets its own narrow sheet rather than the full marketplace shell.
 * Browse, Sell and Cart all need an account, so a navigation bar on the
 * sign-in page is a row of doors that are locked.
 */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="paper-grid flex min-h-dvh flex-col items-center px-3 py-8 sm:px-6 sm:py-14">
      <div className="w-full max-w-md">
        <SheetFrame>
          <div className="border-b border-rule px-5 py-3.5">
            <Link href="/" className="inline-block rounded-sm">
              <span className="font-display text-h3 font-bold tracking-tight text-ink">
                CampusCart
              </span>
              <span className="mt-0.5 block border-t border-rule pt-0.5 text-label font-medium text-ink-faint">
                Second-hand, on campus
              </span>
            </Link>
          </div>
          {children}
        </SheetFrame>

        <p className="mt-4 px-1 text-label leading-relaxed text-ink-faint">
          Only students with a verified college email and a valid roll number can join. You pay
          sellers directly when you meet — CampusCart never holds your money.
        </p>
      </div>
    </div>
  );
}
