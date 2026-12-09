import { X } from "lucide-react";

import { removeFromCart } from "@/app/actions/cart";

/**
 * A plain form, not a client component. Removing something from a cart is a
 * write, and a write that works without JavaScript is one fewer way for the
 * page to be broken.
 */
export function RemoveLine({ cartItemId, title }: { cartItemId: string; title: string }) {
  return (
    <form action={removeFromCart}>
      <input type="hidden" name="cartItemId" value={cartItemId} />
      <button
        type="submit"
        className="flex items-center gap-1 rounded-sm px-1.5 py-1 text-label text-ink-faint transition-colors hover:text-alert"
      >
        <X aria-hidden className="size-3.5" />
        Remove<span className="sr-only"> {title} from your cart</span>
      </button>
    </form>
  );
}
