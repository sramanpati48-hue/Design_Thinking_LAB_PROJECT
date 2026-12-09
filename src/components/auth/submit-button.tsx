"use client";

import { useFormStatus } from "react-dom";

/**
 * Reads the pending state of the form it sits inside, so neither the page nor
 * the form has to thread it down. Disabled while in flight — a second
 * sign-up submission creates a second account request.
 */
export function SubmitButton({
  children,
  pendingLabel,
}: {
  children: React.ReactNode;
  pendingLabel: string;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex h-10 w-full items-center justify-center action text-primary-foreground px-4 text-sm font-semibold text-primary-foreground transition-colors disabled:cursor-default disabled:border-rule disabled:bg-paper-sunk disabled:text-ink-soft"
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
