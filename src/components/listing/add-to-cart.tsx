"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Check, ShoppingBag } from "lucide-react";
import { addToCart, type CartActionState } from "@/app/actions/cart";

const INITIAL: CartActionState = { status: "idle", message: "" };

export function AddToCart({
  productId,
  alreadyInCart,
}: {
  productId: string;
  alreadyInCart: boolean;
}) {
  const [state, formAction, pending] = useActionState(addToCart, INITIAL);
  const added = state.status === "added" || alreadyInCart;

  return (
    <div>
      <form action={formAction}>
        <input type="hidden" name="productId" value={productId} />
        <button
          type="submit"
          disabled={pending || added}
          className="inline-flex h-11 w-full items-center justify-center gap-2 action text-primary-foreground px-5 text-sm font-semibold text-primary-foreground transition-colors disabled:cursor-default disabled:border-rule disabled:bg-paper-sunk disabled:text-ink-soft sm:w-auto"
        >
          {added ? (
            <>
              <Check className="size-4" aria-hidden />
              In your cart
            </>
          ) : (
            <>
              <ShoppingBag className="size-4" aria-hidden />
              {pending ? "Adding…" : "Add to cart"}
            </>
          )}
        </button>
      </form>

      {/* Errors say what happened and what to do next, and never apologise. */}
      <p aria-live="polite" className="mt-2 min-h-5 text-sm">
        {state.status === "error" && <span className="text-alert">{state.message}</span>}
        {state.status === "signin" && (
          <span className="text-ink-soft">
            {state.message}{" "}
            <Link href="/sign-in" className="underline underline-offset-2 hover:text-ink">
              Sign in
            </Link>
          </span>
        )}
        {state.status === "added" && (
          <Link href="/cart" className="text-ink-soft underline underline-offset-2 hover:text-ink">
            Go to your cart
          </Link>
        )}
      </p>
    </div>
  );
}
