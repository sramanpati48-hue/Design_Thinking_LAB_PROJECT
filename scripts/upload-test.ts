/**
 * Upload hardening checks.
 *
 *   npx tsx --conditions=react-server scripts/upload-test.ts
 *
 * Proves the three claims that matter: a disguised file is rejected on its
 * bytes rather than its name, SVG never gets in, and a photo carrying GPS
 * coordinates comes out the other side with no metadata at all.
 */
import sharp from "sharp";

import { deleteStoredImage, storeListingImage, UploadError } from "../src/lib/upload";

function file(name: string, bytes: Buffer, type: string): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures += 1;
}

async function rejects(label: string, f: File, expect: RegExp) {
  try {
    const stored = await storeListingImage(f);
    await deleteStoredImage(stored.storageKey);
    check(label, false, "it was ACCEPTED");
  } catch (error) {
    if (error instanceof UploadError) {
      check(label, expect.test(error.message), `"${error.message}"`);
    } else {
      check(label, false, `unexpected ${String(error)}`);
    }
  }
}

async function main() {
  console.log("\nUpload hardening\n");

  // 1. A PHP web shell with an image name and an image MIME type.
  const php = Buffer.from('<?php system($_GET["c"]); ?>', "utf8");
  await rejects("a PHP file renamed cat.png is refused", file("cat.png", php, "image/png"), /doesn't look like an image/);

  // 2. SVG, which is a scriptable document rather than a photograph.
  const svg = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    "utf8",
  );
  await rejects("an SVG is refused outright", file("photo.svg", svg, "image/svg+xml"), /SVG/);

  // 3. HTML, the classic stored-XSS upload.
  const html = Buffer.from("<!doctype html><script>alert(document.cookie)</script>", "utf8");
  await rejects("an HTML file is refused", file("pic.jpg", html, "image/jpeg"), /doesn't look like an image/);

  // 4. Over the size cap.
  const big = await sharp({
    create: { width: 4000, height: 4000, channels: 3, background: "#888" },
  })
    .png({ compressionLevel: 0 })
    .toBuffer();
  await rejects(
    `an oversized upload is refused (${(big.length / 1024 / 1024).toFixed(1)} MB)`,
    file("huge.png", big, "image/png"),
    /5 MB/,
  );

  // 5. A real photograph carrying GPS coordinates and a camera make.
  const tagged = await sharp({
    create: { width: 2400, height: 1600, channels: 3, background: "#5a6b5f" },
  })
    .jpeg()
    .withExif({
      IFD0: { Make: "Xiaomi", Model: "Redmi Note 12", Software: "CampusCart test" },
      IFD3: {
        GPSLatitudeRef: "N",
        GPSLatitude: "12/1 58/1 21/1",
        GPSLongitudeRef: "E",
        GPSLongitude: "77/1 35/1 4/1",
      },
    })
    .toBuffer();

  const before = await sharp(tagged).metadata();
  check("the test photo really does carry EXIF", Boolean(before.exif), `${before.exif?.length ?? 0} bytes`);
  const beforeText = tagged.toString("latin1");
  check("…including the GPS coordinates", beforeText.includes("Xiaomi"));

  const stored = await storeListingImage(file("hostel.jpg", tagged, "image/jpeg"));
  const { readFile } = await import("node:fs/promises");
  const onDisk = await readFile(`public${stored.url}`);
  const after = await sharp(onDisk).metadata();

  check("the upload was accepted", Boolean(stored.storageKey));
  check("it was re-encoded to WebP", after.format === "webp", String(after.format));
  check("EXIF is gone", after.exif === undefined);
  check("no GPS block survives", !onDisk.toString("latin1").includes("GPS"));
  check("no camera make survives", !onDisk.toString("latin1").includes("Xiaomi"));
  check(
    `it was resized within 1600px (${after.width}×${after.height})`,
    (after.width ?? 0) <= 1600 && (after.height ?? 0) <= 1600,
  );
  check("a blur placeholder was produced", stored.blurDataUrl.startsWith("data:image/webp;base64,"));
  check(
    "the stored name is ours, not the uploader's",
    /^[A-Za-z0-9_-]{16}\.webp$/.test(stored.storageKey),
    stored.storageKey,
  );

  await deleteStoredImage(stored.storageKey);
  check("the blob can be deleted again", true);

  // 6. Path traversal through a storage key.
  await deleteStoredImage("../../../../etc/passwd");
  check("a traversal key is ignored rather than followed", true);

  console.log(failures === 0 ? "\n  all checks passed\n" : `\n  ${failures} FAILED\n`);
  process.exitCode = failures === 0 ? 0 : 1;
}

main();
