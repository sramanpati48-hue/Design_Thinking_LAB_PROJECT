"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { ListingImage } from "./listing-image";

/**
 * Photographs of a used item are the item's condition report, so all of them
 * are reachable. With one image this renders as a plain picture — no
 * thumbnail strip for a strip of one.
 */
export function Gallery({
  images,
  title,
}: {
  images: { url: string }[];
  title: string;
}) {
  const [active, setActive] = useState(0);
  const current = images[active] ?? images[0];

  if (!current) {
    return (
      <div className="grid aspect-square place-items-center rounded-[var(--radius)] border border-rule bg-paper-sunk text-sm text-ink-faint">
        No photo yet
      </div>
    );
  }

  return (
    <div>
      <div className="relative aspect-square overflow-hidden rounded-[var(--radius)] border border-rule bg-paper-sunk shadow-1">
        <ListingImage
          src={current.url}
          alt={images.length > 1 ? `${title}, photo ${active + 1} of ${images.length}` : title}
          sizes="(min-width: 1024px) 32rem, 90vw"
          priority
        />
      </div>

      {images.length > 1 && (
        <ul className="mt-2 flex gap-2">
          {images.map((image, index) => (
            <li key={image.url}>
              <button
                type="button"
                onClick={() => setActive(index)}
                aria-current={index === active ? "true" : undefined}
                className={cn(
                  "relative block size-16 overflow-hidden border bg-paper-sunk transition-colors",
                  index === active ? "border-marigold" : "border-rule hover:border-rule-strong",
                )}
              >
                <ListingImage
                  src={image.url}
                  alt=""
                  sizes="4rem"
                />
                <span className="sr-only">Show photo {index + 1}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
