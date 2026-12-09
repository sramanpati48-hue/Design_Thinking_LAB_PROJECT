import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Seeded demo listings carry locally generated SVG tiles; real uploads will be
 * raster images re-encoded through sharp. Next's optimiser refuses SVG unless
 * `dangerouslyAllowSVG` is set globally, which would also apply to remote
 * images, so SVG sources are passed through unoptimised instead. Rendered as
 * an <img> src, an SVG cannot execute script.
 */
export function ListingImage({
  src,
  alt,
  sizes,
  className,
  priority = false,
}: {
  src: string;
  alt: string;
  sizes: string;
  className?: string;
  priority?: boolean;
}) {
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      unoptimized={src.endsWith(".svg")}
      className={cn("object-cover", className)}
    />
  );
}
