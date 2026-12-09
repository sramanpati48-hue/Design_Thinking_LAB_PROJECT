import { DEMO } from "@/lib/demo/mode";
import { resetDemo } from "@/app/actions/demo";
import Link from "next/link";

/**
 * The footer is itself a title block: three labelled cells divided by
 * hairlines. The content is the three things a new student actually needs to
 * know before using the site, and the first of them — that the platform never
 * holds money — is the reason the whole order flow is shaped the way it is.
 */
const NOTES = [
  {
    label: "Paying",
    body: "You pay the seller directly, in cash or over UPI, when you meet. CampusCart never holds your money and takes no cut.",
  },
  {
    label: "Meeting",
    body: "Hand-overs happen at public spots on campus — the library gate, a block foyer. Hostel room numbers are never shown.",
  },
  {
    label: "Who can join",
    body: "Students with a verified college email address and a valid roll number. One account per roll number.",
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-rule">
      <div className="grid divide-y divide-rule sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {NOTES.map((note) => (
          <div key={note.label} className="px-4 py-4 sm:px-5 sm:py-5">
            <h2 className="font-sans text-label font-semibold text-ink">{note.label}</h2>
            <p className="mt-1.5 max-w-[34ch] text-sm leading-relaxed text-ink-soft">{note.body}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-rule px-4 py-3 sm:px-6">
        <p className="text-label text-ink-faint">
          A student project for a college campus, not a shop.
        </p>
        <nav aria-label="Footer" className="flex items-center gap-5">
          <Link href="/browse" className="rounded-sm text-label text-ink-soft hover:text-ink">
            Browse
          </Link>
          {DEMO ? null : (
            <Link href="/sell" className="rounded-sm text-label text-ink-soft hover:text-ink">
              Sell something
            </Link>
          )}
          <Link href="/help" className="rounded-sm text-label text-ink-soft hover:text-ink">
            How it works
          </Link>
          {/* The demo's cart and orders live in a cookie the page cannot
              clear itself, so the way back to a clean catalogue has to be a
              server action. It sits here rather than in a banner because it
              is for whoever is running the demonstration, not for whoever is
              watching it. */}
          {DEMO ? (
            <form action={resetDemo}>
              <button
                type="submit"
                className="rounded-sm text-label text-ink-soft transition-colors hover:text-ink"
              >
                Reset the demo
              </button>
            </form>
          ) : null}
        </nav>
      </div>
    </footer>
  );
}
