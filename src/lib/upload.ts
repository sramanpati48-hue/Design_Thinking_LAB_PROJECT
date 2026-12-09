import "server-only";

import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import { nanoid } from "nanoid";
import sharp, { type OutputInfo, type Sharp } from "sharp";

import { env } from "@/lib/env";

/**
 * Image intake.
 *
 * Every byte that arrives here came from a stranger's phone, so nothing about
 * the upload is believed:
 *
 *   • The filename and the browser-supplied MIME type are ignored entirely.
 *     `evil.php` renamed to `cat.png` arrives claiming `image/png`, and a
 *     check on either field waves it through. The first bytes of the file are
 *     the only honest description of what it is.
 *
 *   • SVG is rejected outright, not re-encoded. An SVG is a document that can
 *     carry <script>, and the one image format that is also an XSS vector is
 *     not worth supporting for photographs of a kettle.
 *
 *   • Everything accepted is decoded and **re-encoded** rather than stored as
 *     sent. That is what removes EXIF — and EXIF on a photo taken in a hostel
 *     room contains the GPS coordinates of where a student sleeps. Publishing
 *     that next to their name and roll number is a safety problem, not a
 *     theoretical one. Re-encoding also means the stored file is one sharp
 *     wrote, so a payload hidden in a malformed header does not survive.
 *
 *   • `limitInputPixels` caps the decoded dimensions. A 100 KB PNG can declare
 *     30000×30000 and exhaust memory on decode — a decompression bomb.
 */

export { MAX_IMAGE_BYTES, MAX_IMAGES_PER_LISTING } from "./upload-limits";

import { MAX_IMAGE_BYTES } from "./upload-limits";
const MAX_EDGE = 1600;
const MAX_INPUT_PIXELS = 50_000_000;

export type StoredImage = {
  url: string;
  storageKey: string;
  width: number;
  height: number;
  blurDataUrl: string;
};

export class UploadError extends Error {}

/** What the first bytes actually say the file is. */
function sniff(buffer: Buffer): "jpeg" | "png" | "webp" | "svg" | "heif" | null {
  if (buffer.length < 16) return null;

  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "jpeg";

  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return "png";
  }

  if (
    buffer.subarray(0, 4).toString("latin1") === "RIFF" &&
    buffer.subarray(8, 12).toString("latin1") === "WEBP"
  ) {
    return "webp";
  }

  // ISO base media container: "ftyp" at offset 4, brand follows.
  if (buffer.subarray(4, 8).toString("latin1") === "ftyp") {
    const brand = buffer.subarray(8, 12).toString("latin1");
    if (["heic", "heix", "hevc", "hevx", "mif1", "msf1"].includes(brand)) return "heif";
  }

  // An SVG is text, and may open with a comment, a doctype or whitespace.
  const head = buffer.subarray(0, 512).toString("latin1").trimStart().toLowerCase();
  if (head.startsWith("<?xml") || head.startsWith("<svg") || head.startsWith("<!doctype svg")) {
    return "svg";
  }

  return null;
}

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");

/**
 * Validate, re-encode and store one image.
 *
 * Returns the row a `ProductImage` needs. Throws `UploadError` with a message
 * meant for the student; anything else is a real fault and should surface as
 * one.
 */
export async function storeListingImage(file: File): Promise<StoredImage> {
  if (file.size === 0) throw new UploadError("That file is empty.");
  if (file.size > MAX_IMAGE_BYTES) {
    throw new UploadError(
      `${file.name || "That image"} is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 5 MB.`,
    );
  }

  const input = Buffer.from(await file.arrayBuffer());
  if (input.length > MAX_IMAGE_BYTES) throw new UploadError("That image is over the 5 MB limit.");

  const kind = sniff(input);
  if (kind === "svg") {
    throw new UploadError("SVG files aren't accepted. Upload a photo — JPEG, PNG or WebP.");
  }
  if (kind === "heif") {
    throw new UploadError(
      "That looks like an iPhone HEIC photo. Set your camera to Most Compatible, or share it as JPEG first.",
    );
  }
  if (kind === null) {
    throw new UploadError("That doesn't look like an image. JPEG, PNG or WebP only.");
  }

  let pipeline: Sharp;
  try {
    pipeline = sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, animated: false })
      // `.rotate()` with no argument applies the EXIF orientation and then
      // drops it, so the photo is upright without carrying the tag forward.
      .rotate()
      .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true });
  } catch {
    throw new UploadError("That image couldn't be read. Try saving it again.");
  }

  let output: Buffer;
  let info: OutputInfo;
  try {
    // No `.withMetadata()`: sharp drops EXIF, GPS, XMP and ICC by default, and
    // that default is the whole point.
    const result = await pipeline.webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
    output = result.data;
    info = result.info;
  } catch {
    throw new UploadError("That image couldn't be processed. Try a different photo.");
  }

  const blur = await sharp(output).resize(16).webp({ quality: 40 }).toBuffer();
  const blurDataUrl = `data:image/webp;base64,${blur.toString("base64")}`;

  if (env.IMAGE_STORAGE !== "local") {
    throw new UploadError("Remote image storage is not configured.");
  }

  const storageKey = `${nanoid(16)}.webp`;
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, storageKey), output);

  return {
    url: `/uploads/${storageKey}`,
    storageKey,
    width: info.width,
    height: info.height,
    blurDataUrl,
  };
}

/**
 * Remove a stored blob. `storageKey` is checked against a strict shape before
 * it reaches the filesystem — a key is something this module generated, and
 * anything with a slash or a dot-dot in it is not.
 */
export async function deleteStoredImage(storageKey: string): Promise<void> {
  if (!/^[A-Za-z0-9_-]{16}\.webp$/.test(storageKey)) return;
  await unlink(path.join(UPLOAD_DIR, storageKey)).catch(() => {});
}
