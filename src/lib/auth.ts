import "server-only";

import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins/email-otp";

import { checkCampusIdentity, normaliseEmail, normaliseRollNumber } from "@/lib/campus";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { otpMail, sendMail } from "@/lib/mail";

const campusRules = {
  domains: env.CAMPUS_EMAIL_DOMAINS,
  rollNumberPattern: env.CAMPUS_ROLL_NUMBER_PATTERN,
  rollNumberHint: env.CAMPUS_ROLL_NUMBER_HINT,
};

export const auth = betterAuth({
  appName: "CampusCart",
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,

  database: prismaAdapter(db, { provider: "postgresql" }),

  emailAndPassword: {
    enabled: true,
    // Longer than the usual 8. A marketplace account can be used to arrange a
    // meeting with a real person, so account takeover has physical stakes.
    minPasswordLength: 10,
    maxPasswordLength: 128,
    // No listing and no ordering until the college address is proven.
    requireEmailVerification: true,
    autoSignIn: false,
  },

  emailVerification: {
    // Verifying the one-time code signs the student in. They set the password
    // a minute ago and have just proved they control the mailbox; sending
    // them back to a sign-in form proves nothing further.
    autoSignInAfterVerification: true,
  },

  user: {
    additionalFields: {
      rollNumber: { type: "string", required: true, input: true },
      department: { type: "string", required: true, input: true },
      hostel: { type: "string", required: false, input: true },
      phone: { type: "string", required: false, input: true },
      upiId: { type: "string", required: false, input: true },
      bio: { type: "string", required: false, input: true },

      // `input: false` is the important part on these three. Without it a
      // crafted sign-up request could simply include `role: "ADMIN"` or
      // `isBanned: false` in its body and Better Auth would write it through.
      // These are set by the server, never by the registrant.
      role: { type: "string", required: false, input: false, defaultValue: "STUDENT" },
      isBanned: { type: "boolean", required: false, input: false, defaultValue: false },
      ratingAvg: { type: "number", required: false, input: false, defaultValue: 0 },
      ratingCount: { type: "number", required: false, input: false, defaultValue: 0 },
    },
  },

  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh a session at most once a day
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5, // avoid a DB round-trip for the session on every request
    },
  },

  /**
   * Brute-force and spam control on the auth endpoints.
   *
   * Stored in the database, not in memory: serverless hands every instance
   * its own Map, so an in-memory limit is really "limit × instances", and
   * a restart clears it entirely. An attacker does not need to be clever
   * to benefit from either.
   *
   * The custom rules are the two endpoints worth guarding hardest.
   * Sign-in is the password-guessing surface. OTP sending is both a
   * guessing surface and a way to use our mail credits to post someone
   * else's inbox — the limit is per email address, so flooding one student
   * does not lock out the rest of the campus.
   */
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 60,
    customRules: {
      "/sign-in/email": { window: 300, max: 8 },
      "/sign-up/email": { window: 3600, max: 5 },
      "/email-otp/send-verification-otp": { window: 600, max: 4 },
      "/email-otp/verify-email": { window: 600, max: 10 },
      "/forget-password": { window: 3600, max: 5 },
    },
  },

  advanced: {
    cookiePrefix: "campuscart",
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: "lax",
      secure: env.NODE_ENV === "production",
    },
  },

  databaseHooks: {
    user: {
      create: {
        /**
         * The campus gate, enforced server-side at the only point every
         * registration path must pass through. Client-side validation is a
         * convenience; this is the decision that counts.
         */
        before: async (user) => {
          const result = checkCampusIdentity(
            {
              email: user.email,
              // additionalFields are present at runtime but not in the
              // base User type Better Auth hands the hook.
              rollNumber: String((user as { rollNumber?: unknown }).rollNumber ?? ""),
            },
            campusRules,
          );

          if (!result.ok) {
            throw new APIError("BAD_REQUEST", { message: result.message });
          }

          const rollNumber = normaliseRollNumber(result.rollNumber);

          // The unique index on rollNumber is the real guarantee; checking
          // here just turns a raw constraint violation into a usable message.
          const existing = await db.user.findUnique({
            where: { rollNumber },
            select: { id: true },
          });
          if (existing) {
            throw new APIError("BAD_REQUEST", {
              message:
                "An account already exists for that roll number. Try signing in, or reset your password.",
            });
          }

          return {
            data: {
              ...user,
              email: normaliseEmail(user.email),
              rollNumber,
            },
          };
        },
      },
    },
  },

  plugins: [
    emailOTP({
      otpLength: 6,
      expiresIn: 60 * 10, // 10 minutes
      allowedAttempts: 3,
      sendVerificationOnSignUp: true,
      // Default is "plain" — one-time codes sitting readable in the database.
      // Hashing them means a database dump cannot be replayed into accounts.
      storeOTP: "hashed",
      sendVerificationOTP: async ({ email, otp, type }) => {
        await sendMail(otpMail(email, otp, type));
      },
    }),

    // Must stay last: it wraps the handlers so Server Actions can set cookies.
    nextCookies(),
  ],
});

export type Auth = typeof auth;
