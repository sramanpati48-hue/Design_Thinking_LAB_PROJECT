import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { safeNext } from "@/lib/safe-redirect";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage(props: PageProps<"/sign-in">) {
  const search = await props.searchParams;
  const next = safeNext(typeof search.next === "string" ? search.next : null);

  if (await getSession()) redirect(next);

  return <SignInForm next={next} justVerified={search.verified === "1"} />;
}
