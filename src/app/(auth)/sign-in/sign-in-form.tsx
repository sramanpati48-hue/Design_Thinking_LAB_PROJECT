"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signInAction } from "@/app/actions/auth";
import { AUTH_IDLE } from "@/lib/action-state";
import { Field, FormMessage, fieldClass } from "@/components/auth/field";
import { SubmitButton } from "@/components/auth/submit-button";

export function SignInForm({ next, justVerified }: { next: string; justVerified: boolean }) {
  const [state, formAction] = useActionState(signInAction, AUTH_IDLE);

  return (
    <form action={formAction} className="space-y-4 px-5 py-5" noValidate>
      <input type="hidden" name="next" value={next} />

      <div>
        <h1 className="text-h3 font-semibold text-ink">Sign in</h1>
        <p className="mt-1.5 text-sm text-ink-soft">With the college address you registered.</p>
      </div>

      {justVerified && <FormMessage message="Your email is verified. Sign in to continue." tone="info" />}

      {/* Sign-in failures are reported at form level on purpose. Saying which
          of the two was wrong tells an attacker which addresses exist. */}
      {state.status === "error" && <FormMessage message={state.message} tone="error" />}

      <Field label="College email" htmlFor="email">
        <input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          required
          defaultValue={state.values["email"] ?? ""}
          className={fieldClass}
        />
      </Field>

      <Field label="Password" htmlFor="password">
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={fieldClass}
        />
      </Field>

      <SubmitButton pendingLabel="Signing in…">Sign in</SubmitButton>

      <p className="text-label text-ink-soft">
        New here?{" "}
        <Link href="/sign-up" className="underline underline-offset-2 hover:text-ink">
          Create an account
        </Link>
      </p>
    </form>
  );
}
