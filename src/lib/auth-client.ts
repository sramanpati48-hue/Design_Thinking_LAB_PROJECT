"use client";

import { emailOTPClient, inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

/**
 * Browser-side auth client.
 *
 * The extra user fields are declared literally rather than inferred from the
 * server `Auth` type. Inferring would mean importing `@/lib/auth`, and even a
 * type-only import of a module marked `server-only` is a trap waiting for
 * someone to drop the `type` keyword and ship the auth secret to the browser.
 */
export const authClient = createAuthClient({
  plugins: [
    emailOTPClient(),
    inferAdditionalFields({
      user: {
        rollNumber: { type: "string" },
        department: { type: "string" },
        hostel: { type: "string", required: false },
        phone: { type: "string", required: false },
        upiId: { type: "string", required: false },
        bio: { type: "string", required: false },
        role: { type: "string", required: false },
        isBanned: { type: "boolean", required: false },
        ratingAvg: { type: "number", required: false },
        ratingCount: { type: "number", required: false },
      },
    }),
  ],
});

export const { signIn, signUp, signOut, useSession, emailOtp } = authClient;
