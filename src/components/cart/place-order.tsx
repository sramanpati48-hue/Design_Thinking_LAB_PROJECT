"use client";

import { useActionState } from "react";
import { AlertTriangle } from "lucide-react";

import { checkoutAction } from "@/app/actions/checkout";
import { CHECKOUT_IDLE } from "@/lib/action-state";
import { Button } from "@/components/ui/button";
import { useFormStatus } from "react-dom";

function Submit({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full" disabled={disabled || pending}>
      {pending ? "Reserving…" : "Place order"}
    </Button>
  );
}

export function PlaceOrder({ disabled }: { disabled: boolean }) {
  const [state, formAction] = useActionState(checkoutAction, CHECKOUT_IDLE);

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <Submit disabled={disabled} />

      {state.status === "error" ? (
        <div role="alert" className="border border-alert/40 bg-alert-wash px-3 py-2.5 text-sm text-alert">
          <p className="flex items-start gap-2 font-medium">
            <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
            {state.message}
          </p>
          {state.unavailable?.length ? (
            <ul className="mt-1.5 list-inside list-disc pl-6 text-ink-soft">
              {state.unavailable.map((title) => (
                <li key={title}>{title}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {state.status === "signin" ? (
        <p role="alert" className="text-sm text-alert">
          Your session ended. Sign in again to place this order.
        </p>
      ) : null}
    </form>
  );
}
