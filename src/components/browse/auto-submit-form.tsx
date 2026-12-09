"use client";

import { useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * A plain GET form that also submits itself when a control changes.
 *
 * The form works with no JavaScript at all — it has a real submit button and
 * a real action. This only removes the second step for everyone else. A
 * filter that needs a round trip to the client before it does anything is a
 * filter that does nothing on a slow campus connection.
 */
export function AutoSubmitForm({
  children,
  className,
  action = "/browse",
}: {
  children: React.ReactNode;
  className?: string;
  action?: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <form
      ref={formRef}
      action={action}
      method="get"
      className={cn(className)}
      onChange={(event) => {
        /* Text and number inputs fire change on blur, which would submit
           while the student is still typing a price range. They submit on
           Enter or on the button instead. */
        const target = event.target as HTMLElement;
        const type = target.getAttribute("type");
        if (type === "checkbox" || type === "radio" || target.tagName === "SELECT") {
          formRef.current?.requestSubmit();
        }
      }}
    >
      {children}
    </form>
  );
}
