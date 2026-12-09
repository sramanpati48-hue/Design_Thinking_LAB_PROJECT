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

  /** See src/lib/demo/mode.ts. */
  DEMO_MODE: z.stringbool().default(false),
});

/**
 * A demo build has no database, no mailbox and no accounts, so the variables
 * that configure them have nothing to configure. Rather than make someone
 * invent seventeen plausible values to show a catalogue, demo mode supplies
 * its own: a deploy needs DEMO_MODE=true and nothing else.
 *
 * These are deliberately inert. The connection string points nowhere and is
 * never dialled, and the auth secret signs nothing, because demo mode never
 * reaches the code that would use them.
 */
const DEMO_DEFAULTS: Record<string, string> = {
  DATABASE_URL: "postgresql://demo:demo@127.0.0.1:5432/demo",
  BETTER_AUTH_SECRET: "demo-mode-no-sessions-are-ever-issued-0000",
  BETTER_AUTH_URL: "http://localhost:3000",
  CAMPUS_EMAIL_DOMAINS: "students.example.edu.in",
  CAMPUS_ROLL_NUMBER_PATTERN: "^[0-9]{2}[A-Z]{2,4}[0-9]{4}$",
  CAMPUS_ROLL_NUMBER_HINT: "e.g. 21BCS1234",
  CAMPUS_DEPARTMENTS: "CSE,IT,ECE,EEE,MECH,CIVIL,BIOTECH,MBA,MCA",
  CAMPUS_PICKUP_AREAS:
    "Main Library entrance,Academic Block A foyer,Admin Block reception,Central Canteen,Hostel Mess courtyard,Sports Complex gate",
  EMAIL_PROVIDER: "console",
  EMAIL_FROM: "CampusCart <no-reply@campuscart.demo>",
  IMAGE_STORAGE: "local",
  RESERVATION_HOURS: "48",
};

function load() {
  const source: Record<string, string | undefined> = { ...process.env };
  /* The build-time name is inlined by Next, so it is present in the
     deployed server bundle even when the host exposes no runtime variable. */
  if (process.env.NEXT_PUBLIC_DEMO_MODE === "true") source["DEMO_MODE"] = "true";

  if (source["DEMO_MODE"] === "true") {
    for (const [key, value] of Object.entries(DEMO_DEFAULTS)) {
      if (!source[key]) source[key] = value;
    }
  }

  const parsed = schema.safeParse(source);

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
  /* The sweep has nothing to sweep without a database. */
  if (value.NODE_ENV === "production" && !value.DEMO_MODE && !value.CRON_SECRET) {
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
