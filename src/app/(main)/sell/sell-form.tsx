"use client";

import { useActionState } from "react";

import { createListing } from "@/app/actions/listing";
import { LISTING_IDLE } from "@/lib/action-state";
import type { CategoryOption } from "@/lib/queries";
import { Field, FormMessage, fieldClass } from "@/components/auth/field";
import { cn } from "@/lib/utils";
import { SubmitButton } from "@/components/auth/submit-button";
import { PhotoPicker } from "@/components/sell/photo-picker";

const CONDITIONS = [
  { value: "NEW", label: "Unused", note: "Still sealed or never used" },
  { value: "LIKE_NEW", label: "Like new", note: "Barely used, no marks" },
  { value: "GOOD", label: "Good", note: "Used, some wear" },
  { value: "FAIR", label: "Fair", note: "Clear wear, works fine" },
  { value: "POOR", label: "Rough", note: "Battered but usable" },
];

export function SellForm({
  categories,
  pickupAreas,
}: {
  categories: CategoryOption[];
  pickupAreas: readonly string[];
}) {
  const [state, formAction] = useActionState(createListing, LISTING_IDLE);
  const error = (field: string) => (state.field === field ? state.message : undefined);
  const value = (field: string) => state.values[field] ?? "";

  return (
    <form action={formAction} className="flex flex-col gap-5 px-4 py-5 sm:px-6">
      <Field label="Photos" htmlFor="photos" error={error("photos")}>
        <PhotoPicker invalid={state.field === "photos"} />
      </Field>

      <Field
        label="What is it?"
        htmlFor="title"
        hint="The name a buyer would search for — brand, model, edition."
        error={error("title")}
      >
        <input
          id="title"
          name="title"
          required
          maxLength={120}
          defaultValue={value("title")}
          placeholder="Casio FX-991EX Classwiz"
          className={fieldClass}
        />
      </Field>

      <Field
        label="Describe it honestly"
        htmlFor="description"
        hint="Age, condition, what's included. Buyers meet you in person — surprises waste both your afternoons."
        error={error("description")}
      >
        <textarea
          id="description"
          name="description"
          required
          rows={4}
          maxLength={2000}
          defaultValue={value("description")}
          className={cn(fieldClass, "h-auto resize-y py-2 leading-relaxed")}
        />
      </Field>

      <div className="grid items-end gap-4 sm:grid-cols-2">
        <Field label="Your price (₹)" htmlFor="price" error={error("price")}>
          <input
            id="price"
            name="price"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            required
            defaultValue={value("price")}
            className={fieldClass}
          />
        </Field>

        <Field
          label="Original price (₹)"
          htmlFor="mrp"
          hint="Optional — shows buyers the saving."
          error={error("mrp")}
        >
          <input
            id="mrp"
            name="mrp"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            defaultValue={value("mrp")}
            className={fieldClass}
          />
        </Field>
      </div>

      <Field label="Condition" htmlFor="condition" error={error("condition")}>
        <select
          id="condition"
          name="condition"
          required
          key={`condition-${value("condition")}`}
          defaultValue={value("condition")}
          className={fieldClass}
        >
          <option value="">Choose…</option>
          {CONDITIONS.map((condition) => (
            <option key={condition.value} value={condition.value}>
              {condition.label} — {condition.note}
            </option>
          ))}
        </select>
      </Field>

      <div className="grid items-end gap-4 sm:grid-cols-2">
        <Field label="Category" htmlFor="categoryId" error={error("categoryId")}>
          <select
            id="categoryId"
            name="categoryId"
            required
            key={`category-${value("categoryId")}`}
            defaultValue={value("categoryId")}
            className={fieldClass}
          >
            <option value="">Choose…</option>
            {categories.map((parent) =>
              parent.children.length === 0 ? (
                <option key={parent.id} value={parent.id}>
                  {parent.name}
                </option>
              ) : (
                <optgroup key={parent.id} label={parent.name}>
                  <option value={parent.id}>{parent.name} — general</option>
                  {parent.children.map((child) => (
                    <option key={child.id} value={child.id}>
                      {child.name}
                    </option>
                  ))}
                </optgroup>
              ),
            )}
          </select>
        </Field>

        <Field
          label="Where will you meet?"
          htmlFor="pickupArea"
          hint="Public places only. Your hostel is never shown."
          error={error("pickupArea")}
        >
          <select
            id="pickupArea"
            name="pickupArea"
            required
            key={`pickup-${value("pickupArea")}`}
            defaultValue={value("pickupArea")}
            className={fieldClass}
          >
            <option value="">Choose…</option>
            {pickupAreas.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {state.status === "error" && state.field === null ? (
        <FormMessage message={state.message} tone="error" />
      ) : null}

      <SubmitButton pendingLabel="Putting it up…">Put it up</SubmitButton>

      <p className="text-label text-ink-faint">
        Buyers pay you directly when you meet. CampusCart takes no cut and never handles the money.
      </p>
    </form>
  );
}
