import "server-only";

import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

import { env } from "@/lib/env";

/**
 * Pickup codes — the handshake that replaces a payment gateway.
 *
 * CampusCart never holds money, so nothing in the system can observe that a
 * payment cleared. The proof that a deal actually happened is that the buyer
 * can tell the seller a six-digit code only the buyer was shown. The seller
 * types it in, and that is what moves the sub-order to COMPLETED.
 *
 * The code is therefore a bearer credential, and is treated like one:
 *
 *   • Generated with `randomInt`, which draws from the OS CSPRNG. `Math.random`
 *     is predictable and would let someone guess a neighbour's code.
 *   • Only an HMAC of it is stored. A leaked database backup cannot be used to
 *     mark collections as complete.
 *   • HMAC, not a bare SHA-256: the keyspace is only a million values, so a
 *     plain hash could be reversed with a lookup table in seconds. The secret
 *     key makes that impossible without also stealing the key.
 *   • Compared in constant time, so response timing cannot leak a prefix.
 */

const CODE_LENGTH = 6;

/** A zero-padded six-digit code, e.g. "048213". */
export function generatePickupCode(): string {
  return String(randomInt(0, 10 ** CODE_LENGTH)).padStart(CODE_LENGTH, "0");
}

export function hashPickupCode(code: string): string {
  return createHmac("sha256", env.BETTER_AUTH_SECRET)
    .update(normalisePickupCode(code))
    .digest("hex");
}

/** Students read these aloud; tolerate stray spaces and dashes. */
export function normalisePickupCode(code: string): string {
  return code.replace(/[^0-9]/g, "");
}

export function verifyPickupCode(code: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashPickupCode(code), "hex");
  const expected = Buffer.from(expectedHash, "hex");

  // timingSafeEqual throws on a length mismatch, which would itself be a
  // timing signal. Check the length first and bail uniformly.
  if (actual.length !== expected.length) return false;

  return timingSafeEqual(actual, expected);
}

/** Short, unambiguous order reference shown in the UI, e.g. "CC-7F3K2A". */
export function generateOrderReference(): string {
  // No I, O, 0 or 1 — they are indistinguishable when read off a phone screen.
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let out = "";
  for (let i = 0; i < 6; i += 1) {
    out += alphabet[randomInt(0, alphabet.length)];
  }
  return `CC-${out}`;
}
