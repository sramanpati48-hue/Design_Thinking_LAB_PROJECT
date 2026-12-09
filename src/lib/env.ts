import "server-only";

import { z } from "zod";

/**
 * Validated server environment.
 *
 * Parsed once, at module load. A missing or malformed variable fails the boot
 * with a readable list rather than surfacing as `undefined` three layers deep
 * in a request handler at 2am before a submission deadline.
 *
 * `import "server-only"` makes it a build error to pull this into a Client
 * Component, so secrets cannot reach the browser bundle by accident.
 */
const csv = z
  .string()
  .transform((value) =>
    value
      .split(",")
      .map((part) => part.trim().toLowerCase())
      .filter(Boolean),
  )
  .pipe(z.array(z.string()).min(1));

const schema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  DATABASE_URL: z.url(),

  BETTER_AUTH_SECRET: z
    .string()
    .min(32, "BETTER_AUTH_SECRET must be at least 32 characters — generate one with `openssl rand -base64 32`"),
  BETTER_AUTH_URL: z.url(),

  /** Email domains permitted to register, e.g. students.example.edu.in */
  CAMPUS_EMAIL_DOMAINS: csv,

  /** Anchored regex every roll number must satisfy. */
  CAMPUS_ROLL_NUMBER_PATTERN: z.string().min(1),
  CAMPUS_ROLL_NUMBER_HINT: z.string().min(1),

  /** Departments offered at sign-up. Institute-specific, so configurable. */
  CAMPUS_DEPARTMENTS: z
    .string()
    .default("CSE,IT,ECE,EEE,MECH,CIVIL,BIOTECH,MBA,MCA")
    .transform((value) =>
      value
        .split(",")
        .map((part) => part.trim().toUpperCase())
        .filter(Boolean),
    )
    .pipe(z.array(z.string()).min(1)),

  /**
   * Where hand-overs may be arranged. A fixed list of public, busy places,
   * not free text — a seller typing "H4 room 212" would be publishing where
   * they sleep to everyone on the site.
   */
  CAMPUS_PICKUP_AREAS: z
    .string()
    .default(
      "Main Library entrance,Academic Block A foyer,Admin Block reception,Central Canteen,Hostel Mess courtyard,Sports Complex gate",
    )
    .transform((value) => value.split(",").map((part) => part.trim()).filter(Boolean))
    .pipe(z.array(z.string()).min(1)),

  EMAIL_PROVIDER: z.enum(["console", "resend"]).default("console"),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().min(1),

  IMAGE_STORAGE: z.enum(["local", "cloudinary"]).default("local"),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),

  RESERVATION_HOURS: z.coerce.number().int().positive().default(48),

  /**
   * Bearer token the scheduled sweep must present. Optional in development,
   * where there is no scheduler; required in production, enforced below,
   * because an unauthenticated endpoint that writes to every live
   * reservation is not something to leave open.
   */
  CRON_SECRET: z.string().min(16).optional(),
});

function load() {
  const parsed = schema.safeParse(process.env);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  • ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");
    throw new Error(
      `Invalid environment configuration:\n${issues}\n\nCopy .env.example to .env.local and fill it in.`,
    );
  }

  const value = parsed.data;

  // Cross-field rules the per-field schema cannot express.
  if (value.EMAIL_PROVIDER === "resend" && !value.RESEND_API_KEY) {
    throw new Error("EMAIL_PROVIDER is \"resend\" but RESEND_API_KEY is empty.");
  }
  if (value.NODE_ENV === "production" && !value.CRON_SECRET) {
    throw new Error(
      "CRON_SECRET is required in production — generate one with `openssl rand -base64 32`.",
    );
  }
  if (
    value.IMAGE_STORAGE === "cloudinary" &&
    !(value.CLOUDINARY_CLOUD_NAME && value.CLOUDINARY_API_KEY && value.CLOUDINARY_API_SECRET)
  ) {
    throw new Error(
      'IMAGE_STORAGE is "cloudinary" but one or more CLOUDINARY_* variables are empty.',
    );
  }

  return value;
}

export const env = load();

export type Env = typeof env;
