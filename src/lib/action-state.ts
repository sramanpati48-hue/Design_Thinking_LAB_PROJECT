/**
 * The initial state and shape of every `useActionState` form in the app.
 *
 * These live here rather than beside their actions because a `"use server"`
 * module may only export async functions. A plain `const` exported from one
 * is not an error at compile time: it either reaches the client as
 * `undefined` or trips Next's "can only export async functions" guard at
 * request time. Both failures happened while this was being built, which is
 * why all of it now sits in one ordinary module.
 */
export type AuthField =
  | "name"
  | "email"
  | "rollNumber"
  | "department"
  | "password"
  | "otp"
  | null;

export type AuthFormState = {
  status: "idle" | "error";
  message: string;
  field: AuthField;
  /** Echoed back so one mistyped field does not empty the whole form. */
  values: Record<string, string>;
};

export const AUTH_IDLE: AuthFormState = {
  status: "idle",
  message: "",
  field: null,
  values: {},
};

export function authError(
  message: string,
  field: AuthField,
  values: Record<string, string>,
): AuthFormState {
  return { status: "error", message, field, values };
}

/* --- checkout ------------------------------------------------------- */

export type CheckoutState =
  | { status: "idle" }
  | { status: "signin" }
  | { status: "error"; message: string; unavailable?: string[] };

export const CHECKOUT_IDLE: CheckoutState = { status: "idle" };

/* --- seller pickup confirmation -------------------------------------- */

export type PickupState = {
  status: "idle" | "error" | "done";
  message: string;
  /** Which sub-order the message belongs to, so one row's error stays in that row. */
  subOrderId: string | null;
};

export const PICKUP_IDLE: PickupState = { status: "idle", message: "", subOrderId: null };

/* --- creating a listing ---------------------------------------------- */

export type ListingField =
  | "title"
  | "description"
  | "price"
  | "mrp"
  | "condition"
  | "categoryId"
  | "pickupArea"
  | "photos"
  | null;

export type ListingFormState = {
  status: "idle" | "error";
  message: string;
  field: ListingField;
  values: Record<string, string>;
};

export const LISTING_IDLE: ListingFormState = {
  status: "idle",
  message: "",
  field: null,
  values: {},
};

/**
 * Reporting a listing. One shape for both the refusal and the thank-you,
 * because the form shows either in the same place.
 */
export type ReportState = {
  status: "idle" | "error" | "done";
  message: string;
};

export const REPORT_IDLE: ReportState = { status: "idle", message: "" };
