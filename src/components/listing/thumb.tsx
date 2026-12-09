import { cn } from "@/lib/utils";
import { ListingImage } from "./listing-image";

/**
 * A small square thumbnail for list rows.
 *
 * The wrapper carries `relative` deliberately: `ListingImage` renders with
 * `fill`, so without a positioned ancestor the image escapes its box and
 * lays itself over the whole viewport.
 */
export function Thumb({
  src,
  alt,
  size = "size-11",
  className,
}: {
  src?: string;
  alt: string;
  size?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative shrink-0 overflow-hidden rounded-[calc(var(--radius)*0.6)] border border-rule bg-paper-sunk",
        size,
        className,
      )}
    >
      {src ? <ListingImage src={src} alt={alt} sizes="64px" /> : null}
    </div>
  );
}
