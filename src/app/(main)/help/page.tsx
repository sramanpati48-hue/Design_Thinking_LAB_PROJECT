import type { Metadata } from "next";
import Link from "next/link";

import { DEMO } from "@/lib/demo/mode";

export const metadata: Metadata = {
  title: "How it works",
  description: "Buying and selling on campus, and why CampusCart never holds your money.",
};

const STEPS = [
  {
    heading: "Find it, hold it",
    body: "Add a listing to your cart and place the order. That holds the item for 48 hours so nobody else can take it while you arrange to meet. Nothing is paid yet.",
  },
  {
    heading: "Meet on campus",
    body: "The order page shows where to meet and reveals the seller's phone number — it is hidden until then. If your cart had items from three sellers, you get three separate arrangements, each with its own code.",
  },
  {
    heading: "Pay the seller yourself",
    body: "Cash, or tap the UPI link to pay them directly from your own app. The money goes from you to them and never passes through CampusCart.",
  },
  {
    heading: "Read out your code",
    body: "Each arrangement has a six-digit pickup code. Read it out once you have the item; the seller types it into their dashboard and the sale is done.",
  },
];

export default function HelpPage() {
  return (
    <div>
      <header className="border-b border-rule px-4 py-5 sm:px-6">
        <h1 className="font-display text-title text-ink">How it works</h1>
        <p className="mt-1 max-w-prose text-sm text-ink-soft">
          CampusCart introduces two students and proves the handover. It is not a shop, and it
          never touches your money.
        </p>
      </header>

      <ol className="divide-y divide-rule">
        {STEPS.map((step, index) => (
          <li key={step.heading} className="flex gap-4 px-4 py-5 sm:px-6">
            <span
              aria-hidden
              className="mt-0.5 flex size-7 shrink-0 items-center justify-center border border-rule-strong text-sm tabular-nums text-ink-soft"
            >
              {index + 1}
            </span>
            <div>
              <h2 className="font-medium text-ink">{step.heading}</h2>
              <p className="mt-1 max-w-prose text-sm leading-relaxed text-ink-soft">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>

      <section className="border-t border-rule bg-paper-sunk px-4 py-5 sm:px-6">
        <h2 className="font-medium text-ink">Why there is no &ldquo;Pay now&rdquo; button</h2>
        <p className="mt-1 max-w-prose text-sm leading-relaxed text-ink-soft">
          Collecting your money and passing it to the seller would make CampusCart a payment
          aggregator, which needs an RBI licence and identity checks on every student selling a
          used textbook. So it does not do that. You pay the seller directly, and the pickup code
          is what records that the item changed hands.{" "}
          <strong className="font-medium text-ink">
            Nobody from CampusCart will ever ask you to send money anywhere.
          </strong>
        </p>
      </section>

      <section className="border-t border-rule px-4 py-5 sm:px-6">
        <h2 className="font-medium text-ink">Staying safe</h2>
        <ul className="mt-1 max-w-prose list-disc space-y-1 pl-5 text-sm leading-relaxed text-ink-soft">
          <li>Meet at the suggested public spots. Never a hostel room.</li>
          <li>Check the item before you pay. Once you read out the code, the sale is closed.</li>
          <li>Report anything that looks wrong — there is a link on every listing.</li>
        </ul>
      </section>

      {DEMO ? null : (
        <div className="border-t border-rule px-4 py-5 sm:px-6">
          <Link
            href="/sell"
            className="pressable inline-flex border border-rule-strong px-3 py-1.5 text-sm text-ink transition-colors hover:bg-paper-sunk"
          >
            List something of your own
          </Link>
        </div>
      )}
    </div>
  );
}
