import { DEMO } from "@/lib/demo/mode";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getSession } from "@/lib/session";
import { getCategoryOptions } from "@/lib/queries";
import { getCampusRules } from "@/lib/campus-rules";
import { SellForm } from "./sell-form";

export const metadata: Metadata = {
  title: "Sell something",
  description: "List a book, calculator or anything else you are done with.",
};

export default async function SellPage() {
  const session = await getSession();
  if (!session) redirect("/sign-in?next=%2Fsell");

  const [categories, rules] = await Promise.all([
    getCategoryOptions(),
    Promise.resolve(getCampusRules()),
  ]);

  return (
    <div className="mx-auto w-full max-w-2xl">
      <header className="border-b border-rule px-4 py-5 sm:px-6">
        <h1 className="font-display text-title text-ink">Sell something</h1>
        <p className="mt-1 max-w-prose text-sm text-ink-soft">
          It stays up until someone orders it. You meet them on campus, they pay you, and you type
          in the code they read out.
        </p>
        {DEMO ? (
          <p className="mt-2 max-w-prose text-sm text-marigold-deep">
            Listing is switched off in this demonstration build — there is no database to keep a
            listing in and nowhere to store its photographs. The form below is here so you can see
            what sellers fill in; it will not submit.
          </p>
        ) : null}
      </header>

      <SellForm categories={categories} pickupAreas={rules.pickupAreas} />
    </div>
  );
}
