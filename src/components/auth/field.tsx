import { cn } from "@/lib/utils";

/** Shared input styling, so every auth field is the same object. */
export const fieldClass =
  "h-10 w-full min-w-0 control border border-rule bg-paper-raised px-3 text-sm text-ink placeholder:text-ink-faint aria-[invalid=true]:border-alert";

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-label font-semibold text-ink">
        {label}
      </label>
      {hint && (
        <p id={`${htmlFor}-hint`} className="mt-0.5 text-label text-ink-faint">
          {hint}
        </p>
      )}
      <div className="mt-1.5">{children}</div>
      {error && (
        <p id={`${htmlFor}-error`} className="mt-1 text-label text-alert">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * The form-level message. Anything that is not tied to one field lands here —
 * a wrong password, a duplicate roll number, a mail that would not send.
 */
export function FormMessage({ message, tone }: { message: string; tone: "error" | "info" }) {
  if (!message) return null;
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "border px-3 py-2 text-sm",
        tone === "error"
          ? "border-alert/30 bg-alert-wash text-alert"
          : "border-rule bg-paper-sunk text-ink-soft",
      )}
    >
      {message}
    </p>
  );
}
