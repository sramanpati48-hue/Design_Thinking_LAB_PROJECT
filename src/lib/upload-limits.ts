/**
 * The two upload limits the browser also needs to know.
 *
 * They live apart from `src/lib/upload.ts` because that module is
 * `server-only` — it pulls in sharp and the filesystem — and a Client
 * Component importing it would drag a native binary into the browser bundle.
 */
export const MAX_IMAGES_PER_LISTING = 6;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
