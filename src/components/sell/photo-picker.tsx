"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";

import { MAX_IMAGES_PER_LISTING } from "@/lib/upload-limits";

type Picked = { file: File; url: string };

/**
 * Photo picker with local previews.
 *
 * The previews let a seller confirm they picked the right pictures before
 * waiting on an upload. Nothing here is a security control: `accept` and the
 * count are conveniences, and the server re-checks both from the bytes up.
 *
 * The object URLs are created in the change handler rather than in an effect,
 * so there is no render-then-correct pass. They are revoked by the effect's
 * cleanup, which runs both when the selection changes and on unmount.
 *
 * The reset listener is not optional. React calls `form.reset()` once a form
 * action resolves, which empties `input.files` — so after a validation error
 * the previews would still be sitting there while the input the form
 * actually submits had been quietly cleared, and the next submit would fail
 * with "add at least one photo" on a page showing a photo. Text fields are
 * repopulated from the echoed values; a file input has no `defaultValue`, so
 * it has to be put back by hand.
 */
export function PhotoPicker({ invalid }: { invalid?: boolean }) {
  const [picked, setPicked] = useState<Picked[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => picked.forEach((item) => URL.revokeObjectURL(item.url)), [picked]);

  useEffect(() => {
    const input = inputRef.current;
    const form = input?.form;
    if (!input || !form) return;

    const restore = () => {
      if (picked.length === 0) return;
      // The browser clears the input as part of the reset, so put the files
      // back once that has happened rather than during the event.
      queueMicrotask(() => {
        const transfer = new DataTransfer();
        picked.forEach((item) => transfer.items.add(item.file));
        input.files = transfer.files;
      });
    };

    form.addEventListener("reset", restore);
    return () => form.removeEventListener("reset", restore);
  }, [picked]);

  /* The real <input type="file"> stays the form's source of truth, so this
     degrades to a plain multi-file input if the JavaScript never arrives. */
  function replace(next: File[]) {
    const transfer = new DataTransfer();
    next.forEach((file) => transfer.items.add(file));
    if (inputRef.current) inputRef.current.files = transfer.files;

    setPicked(next.map((file) => ({ file, url: URL.createObjectURL(file) })));
  }

  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor="photos"
        className={`flex cursor-pointer items-center gap-2 border border-dashed px-3 py-3 text-sm transition-colors hover:bg-paper-sunk ${
          invalid ? "border-alert text-alert" : "border-rule-strong text-ink-soft"
        }`}
      >
        <ImagePlus aria-hidden className="size-4" />
        {picked.length === 0
          ? "Choose photos — up to six, 5 MB each"
          : `${picked.length} photo${picked.length === 1 ? "" : "s"} chosen — choose again to replace`}
      </label>

      <input
        ref={inputRef}
        id="photos"
        name="photos"
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={(event) =>
          replace(Array.from(event.target.files ?? []).slice(0, MAX_IMAGES_PER_LISTING))
        }
      />

      {picked.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {picked.map((item, index) => (
            <li key={item.url} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- a blob: URL from the
                  file the student just chose; there is nothing for the optimiser to fetch. */}
              <img
                src={item.url}
                alt={`Photo ${index + 1}: ${item.file.name}`}
                className="size-20 rounded-[calc(var(--radius)*0.6)] border border-rule object-cover shadow-1"
              />
              <button
                type="button"
                aria-label={`Remove photo ${index + 1}`}
                onClick={() => replace(picked.filter((_, i) => i !== index).map((p) => p.file))}
                /* 20px visible, 40px target. The badge has to stay small to
                 sit on the corner of an 80px thumbnail without covering
                 the photograph, so the extra area comes from a
                 pseudo-element rather than from the button's own box. */
              className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full border border-rule bg-paper-raised text-ink-faint shadow-1 transition-colors before:absolute before:-inset-2.5 before:content-[''] hover:text-alert"
              >
                <X aria-hidden className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <p className="text-label text-ink-faint">
        The first photo is the one buyers see in the grid. Location data is removed from every
        photo before it is stored.
      </p>
    </div>
  );
}
