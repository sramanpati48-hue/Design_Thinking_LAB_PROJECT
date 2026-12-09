import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { VerifyForm } from "./verify-form";

export const metadata: Metadata = { title: "Verify your email" };

export default async function VerifyPage(props: PageProps<"/verify">) {
  if (await getSession()) redirect("/");

  const { email } = await props.searchParams;
  const parsed = z.email().max(120).safeParse(typeof email === "string" ? email : "");

  /* Landing here without an address means the link was edited or the flow
     was resumed in a new tab. Point back rather than render a dead form. */
  if (!parsed.success) {
    return (
      <div className="space-y-3 px-5 py-6">
        <h1 className="text-h3 font-semibold text-ink">Which account?</h1>
        <p className="text-sm leading-relaxed text-ink-soft">
          This page needs to know which address to verify. Start from sign-in and we will send you
          a fresh code.
        </p>
        <Link
          href="/sign-in"
          className="inline-flex h-10 items-center pressable border border-rule px-3 text-sm font-medium text-ink transition-colors hover:border-rule-strong hover:bg-paper-sunk"
        >
          Go to sign in
        </Link>
      </div>
    );
  }

  return <VerifyForm email={parsed.data} />;
}
