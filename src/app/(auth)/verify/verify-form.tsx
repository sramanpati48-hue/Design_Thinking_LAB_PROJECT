"use client";

import { useActionState } from "react";
import { resendOtpAction, verifyOtpAction } from "@/app/actions/auth";
import { AUTH_IDLE } from "@/lib/action-state";
import { Field, FormMessage, fieldClass } from "@/components/auth/field";
import { SubmitButton } from "@/components/auth/submit-button";

export function VerifyForm({ email }: { email: string }) {
  const [state, formAction] = useActionState(verifyOtpAction, AUTH_IDLE);
  const [resendState, resendAction, resending] = useActionState(resendOtpAction, AUTH_IDLE);

  return (
    <div className="space-y-4 px-5 py-5">
      <div>
        <h1 className="text-h3 font-semibold text-ink">Check your college inbox</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
          We sent a six-digit code to <span className="text-ink">{email}</span>. It expires in ten
          minutes.
        </p>
      </div>

      {state.status === "error" && state.field === null && (
        <FormMessage message={state.message} tone="error" />
      )}
      {resendState.status === "error" && <FormMessage message={resendState.message} tone="error" />}
      {resendState.status === "idle" && resendState.message && (
        <FormMessage message={resendState.message} tone="info" />
      )}

      <form action={formAction} noValidate>
        <input type="hidden" name="email" value={email} />
        <Field label="Your code" htmlFor="otp" error={state.field === "otp" ? state.message : undefined}>
          <input
            id="otp"
            name="otp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={6}
            required
            autoFocus
            aria-invalid={state.field === "otp"}
            className={`${fieldClass} h-12 text-center font-mono text-xl tracking-[0.5em]`}
          />
        </Field>

        <div className="mt-4">
          <SubmitButton pendingLabel="Checking…">Verify and sign in</SubmitButton>
        </div>
      </form>

      {/* Its own form: resending must not submit the code field, and a
          wrongly typed code should survive a resend. */}
      <form action={resendAction} className="border-t border-rule pt-4">
        <input type="hidden" name="email" value={email} />
        <p className="text-label text-ink-soft">
          Nothing arrived?{" "}
          <button
            type="submit"
            disabled={resending}
            className="rounded-sm underline underline-offset-2 hover:text-ink disabled:no-underline disabled:opacity-60"
          >
            {resending ? "Sending…" : "Send another code"}
          </button>
        </p>
      </form>
    </div>
  );
}
