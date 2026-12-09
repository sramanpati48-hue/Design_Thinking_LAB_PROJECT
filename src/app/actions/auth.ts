"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { APIError } from "better-auth/api";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { checkCampusIdentity } from "@/lib/campus";
import { getCampusRules } from "@/lib/campus-rules";
import { safeNext } from "@/lib/safe-redirect";
import {
  authError as fail,
  type AuthField,
  type AuthFormState,
} from "@/lib/action-state";

/**
 * Better Auth throws `APIError` for expected refusals — a duplicate address,
 * a wrong password, an unverified mailbox. Anything else is a real fault and
 * should not be reported to the visitor as if they had mistyped something.
 */
function describe(error: unknown, fallback: string): string {
  if (error instanceof APIError) {
    const message = typeof error.body?.message === "string" ? error.body.message : "";
    return message || fallback;
  }
  throw error;
}

const signUpSchema = z.object({
  name: z.string().trim().min(2, "Tell us your name as it appears on your ID card.").max(80),
  email: z.email("That is not a valid email address.").max(120),
  rollNumber: z.string().trim().min(3).max(20),
  department: z.string().trim().min(1, "Pick your department.").max(30),
  password: z
    .string()
    .min(10, "Use at least 10 characters. A short phrase you will remember beats a cryptic word.")
    .max(128),
});

export async function signUpAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const raw = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    rollNumber: String(formData.get("rollNumber") ?? ""),
    department: String(formData.get("department") ?? ""),
    password: String(formData.get("password") ?? ""),
  };
  const echo = {
    name: raw.name,
    email: raw.email,
    rollNumber: raw.rollNumber,
    department: raw.department,
  };

  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0]!;
    return fail(issue.message, (issue.path[0] as AuthField) ?? null, echo);
  }

  const rules = getCampusRules();
  if (!rules.departments.includes(parsed.data.department)) {
    return fail("Pick your department from the list.", "department", echo);
  }

  /* The same check the database hook runs. Doing it here too is not
     duplication for its own sake — it turns a generic 400 into a message
     attached to the field that caused it. The hook remains the decision
     that counts, because it is the only point every registration path
     passes through. */
  const campus = checkCampusIdentity(parsed.data, rules);
  if (!campus.ok) return fail(campus.message, campus.field, echo);

  try {
    await auth.api.signUpEmail({
      body: {
        name: parsed.data.name,
        email: campus.email,
        password: parsed.data.password,
        rollNumber: campus.rollNumber,
        department: parsed.data.department,
      },
      headers: await headers(),
    });
  } catch (error) {
    return fail(
      describe(error, "That account could not be created. Check the details and try again."),
      null,
      echo,
    );
  }

  /* `sendVerificationOnSignUp` has already mailed the code. */
  redirect(`/verify?email=${encodeURIComponent(campus.email)}`);
}

const verifySchema = z.object({
  email: z.email().max(120),
  otp: z
    .string()
    .trim()
    .regex(/^[0-9]{6}$/, "The code is six digits."),
});

export async function verifyOtpAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const raw = {
    email: String(formData.get("email") ?? ""),
    otp: String(formData.get("otp") ?? "").replace(/\s+/g, ""),
  };

  const parsed = verifySchema.safeParse(raw);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]!.message, "otp", { email: raw.email });
  }

  try {
    /* Verifying signs the student in — see `autoSignInAfterVerification`. */
    await auth.api.verifyEmailOTP({
      body: { email: parsed.data.email, otp: parsed.data.otp },
      headers: await headers(),
    });
  } catch (error) {
    return fail(
      describe(error, "That code did not match. Check it, or send yourself a new one."),
      "otp",
      { email: raw.email },
    );
  }

  redirect("/");
}

export async function resendOtpAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = z.email().max(120).safeParse(String(formData.get("email") ?? ""));
  if (!email.success) {
    return fail("Start again from the sign-up form.", "email", {});
  }

  try {
    await auth.api.sendVerificationOTP({
      body: { email: email.data, type: "email-verification" },
      headers: await headers(),
    });
  } catch (error) {
    return fail(describe(error, "That code could not be sent. Try again in a moment."), null, {
      email: email.data,
    });
  }

  return { status: "idle", message: "A new code is on its way.", field: null, values: { email: email.data } };
}

const signInSchema = z.object({
  email: z.email("That is not a valid email address.").max(120),
  password: z.string().min(1, "Enter your password.").max(128),
});

export async function signInAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const raw = {
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  };
  const next = safeNext(String(formData.get("next") ?? ""));

  const parsed = signInSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0]!;
    return fail(issue.message, (issue.path[0] as AuthField) ?? null, { email: raw.email });
  }

  let unverified = false;
  try {
    await auth.api.signInEmail({
      body: { email: parsed.data.email, password: parsed.data.password },
      headers: await headers(),
    });
  } catch (error) {
    if (error instanceof APIError && error.status === 403) {
      /* The address exists but has never been confirmed. Send them to the
         code rather than leaving them stuck on a form that will keep
         refusing them. */
      unverified = true;
    } else {
      return fail(
        describe(error, "That email and password do not match an account."),
        null,
        { email: raw.email },
      );
    }
  }

  if (unverified) {
    redirect(`/verify?email=${encodeURIComponent(parsed.data.email)}`);
  }

  redirect(next);
}

export async function signOutAction(): Promise<void> {
  await auth.api.signOut({ headers: await headers() });
  redirect("/");
}
