"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUpAction } from "@/app/actions/auth";
import { AUTH_IDLE } from "@/lib/action-state";
import type { PublicCampusRules } from "@/lib/campus-rules";
import { Field, FormMessage, fieldClass } from "@/components/auth/field";
import { SubmitButton } from "@/components/auth/submit-button";

export function SignUpForm({ rules }: { rules: PublicCampusRules }) {
  const [state, formAction] = useActionState(signUpAction, AUTH_IDLE);
  const error = (field: string) => (state.field === field ? state.message : undefined);
  const value = (field: string) => state.values[field] ?? "";

  const domainList = rules.domains.map((domain) => `@${domain}`).join(" or ");

  return (
    <form action={formAction} className="space-y-4 px-5 py-5" noValidate>
      {state.status === "error" && state.field === null && (
        <FormMessage message={state.message} tone="error" />
      )}

      <Field label="Full name" htmlFor="name" error={error("name")}>
        <input
          id="name"
          name="name"
          type="text"
          autoComplete="name"
          required
          defaultValue={value("name")}
          aria-invalid={state.field === "name"}
          className={fieldClass}
        />
      </Field>

      <Field
        label="College email"
        htmlFor="email"
        hint={`Ends in ${domainList}`}
        error={error("email")}
      >
        <input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          required
          defaultValue={value("email")}
          aria-invalid={state.field === "email"}
          aria-describedby="email-hint"
          className={fieldClass}
        />
      </Field>

      <div className="grid items-end gap-4 sm:grid-cols-2">
        <Field
          label="Roll number"
          htmlFor="rollNumber"
          hint={rules.rollNumberHint}
          error={error("rollNumber")}
        >
          <input
            id="rollNumber"
            name="rollNumber"
            type="text"
            autoCapitalize="characters"
            spellCheck={false}
            required
            defaultValue={value("rollNumber")}
            aria-invalid={state.field === "rollNumber"}
            aria-describedby="rollNumber-hint"
            className={`${fieldClass} font-mono uppercase`}
          />
        </Field>

        <Field label="Department" htmlFor="department" error={error("department")}>
          <select
            id="department"
            name="department"
            required
            key={`department-${value("department")}`}
            defaultValue={value("department")}
            aria-invalid={state.field === "department"}
            className={fieldClass}
          >
            <option value="">Choose…</option>
            {rules.departments.map((department) => (
              <option key={department} value={department}>
                {department}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field
        label="Password"
        htmlFor="password"
        hint="At least 10 characters. A phrase you will remember beats a cryptic word."
        error={error("password")}
      >
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
          aria-invalid={state.field === "password"}
          aria-describedby="password-hint"
          className={fieldClass}
        />
      </Field>

      <SubmitButton pendingLabel="Creating your account…">Create account</SubmitButton>

      <p className="text-label text-ink-soft">
        Already have an account?{" "}
        <Link href="/sign-in" className="underline underline-offset-2 hover:text-ink">
          Sign in
        </Link>
      </p>
    </form>
  );
}
