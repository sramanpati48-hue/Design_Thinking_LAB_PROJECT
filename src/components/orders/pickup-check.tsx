"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { completePickup } from "@/app/actions/seller";
import { PICKUP_IDLE } from "@/lib/action-state";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="border border-marigold bg-marigold-wash px-3 py-2 text-sm font-medium text-marigold-deep transition-colors hover:bg-marigold/15 disabled:opacity-60"
    >
      {pending ? "Checking…" : "Mark collected"}
    </button>
  );
}

/**
 * Where the seller types the code the buyer reads out. This is the moment the
 * sale actually completes, so it is the one marigold action in the row.
 */
export function PickupCheck({ subOrderId }: { subOrderId: string }) {
  const [state, formAction] = useActionState(completePickup, PICKUP_IDLE);
  const mine = state.subOrderId === subOrderId ? state : null;

  return (
    <form action={formAction} className="flex flex-col gap-1.5">
      <input type="hidden" name="subOrderId" value={subOrderId} />

      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={`code-${subOrderId}`} className="sr-only">
          Pickup code from the buyer
        </label>
        <input
          id={`code-${subOrderId}`}
          name="code"
          inputMode="numeric"
          autoComplete="off"
          maxLength={11}
          placeholder="000000"
          aria-invalid={mine?.status === "error"}
          aria-describedby={mine ? `code-msg-${subOrderId}` : undefined}
          className={`w-32 border bg-paper-raised px-3 py-2 text-center font-mono text-sm tracking-[0.35em] text-ink placeholder:text-ink-faint/50 ${
            mine?.status === "error" ? "border-alert" : "border-rule-strong"
          }`}
        />
        <Submit />
      </div>

      {mine && mine.status !== "idle" ? (
        <p
          id={`code-msg-${subOrderId}`}
          role="status"
          className={`text-label ${mine.status === "error" ? "text-alert" : "text-ink-soft"}`}
        >
          {mine.message}
        </p>
      ) : null}
    </form>
  );
}
