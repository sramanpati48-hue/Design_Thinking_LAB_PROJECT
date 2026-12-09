import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCampusRules } from "@/lib/campus-rules";
import { getSession } from "@/lib/session";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: "Create an account" };

export default async function SignUpPage() {
  if (await getSession()) redirect("/");
  return <SignUpForm rules={getCampusRules()} />;
}
