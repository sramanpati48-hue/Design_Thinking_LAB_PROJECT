/**
 * The campus gate.
 *
 * CampusCart is only useful if everyone on it is genuinely a student here —
 * that is the entire trust model behind meeting a stranger to hand over cash.
 *
 * Two independent checks, because neither is sufficient alone:
 *
 *   1. Email domain. Proves the person controls an institute mailbox. It does
 *      NOT prove current enrolment: most colleges let alumni keep their
 *      address for life, so a valid domain can belong to someone who graduated
 *      six years ago.
 *
 *   2. Roll number. Encodes the admission year and department, so the format
 *      check doubles as a rough enrolment-era check, and the unique constraint
 *      stops one person holding several accounts.
 *
 * These functions are pure so they can run in the browser for instant form
 * feedback and on the server for the decision that actually counts. The server
 * never trusts the client's verdict.
 */

export type CampusRules = {
  /** Lower-cased domains permitted to register. */
  domains: readonly string[];
  /** Anchored regex source the roll number must match. */
  rollNumberPattern: string;
  /** Human-readable description of the expected roll-number format. */
  rollNumberHint: string;
};

/** Normalises for storage and comparison: trimmed, lower-cased. */
export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Roll numbers are conventionally upper-case; store them that way. */
export function normaliseRollNumber(rollNumber: string): string {
  return rollNumber.trim().toUpperCase();
}

/** The part after the single `@`, or null if the address is malformed. */
export function emailDomain(email: string): string | null {
  const parts = normaliseEmail(email).split("@");
  if (parts.length !== 2) return null;
  const [local, domain] = parts;
  if (!local || !domain || !domain.includes(".")) return null;
  return domain;
}

/**
 * True when the address belongs to an allowed institute domain.
 *
 * Subdomains count: `students.example.edu.in` is accepted when
 * `example.edu.in` is allowed. The boundary check on the preceding character
 * stops `notexample.edu.in` from sneaking through as a suffix match.
 */
export function isCampusEmail(email: string, domains: readonly string[]): boolean {
  const domain = emailDomain(email);
  if (!domain) return false;

  return domains.some(
    (allowed) => domain === allowed || domain.endsWith(`.${allowed}`),
  );
}

export function isValidRollNumber(rollNumber: string, pattern: string): boolean {
  const value = normaliseRollNumber(rollNumber);
  if (!value) return false;

  let regex: RegExp;
  try {
    regex = new RegExp(pattern);
  } catch {
    // A misconfigured pattern must fail closed, never wave everyone through.
    return false;
  }

  return regex.test(value);
}

export type CampusCheck =
  | { ok: true; email: string; rollNumber: string }
  | { ok: false; field: "email" | "rollNumber"; message: string };

/** Runs both checks and reports the first failure, ready to show on a form. */
export function checkCampusIdentity(
  input: { email: string; rollNumber: string },
  rules: CampusRules,
): CampusCheck {
  const email = normaliseEmail(input.email);
  const rollNumber = normaliseRollNumber(input.rollNumber);

  if (!isCampusEmail(email, rules.domains)) {
    const list = rules.domains.map((d) => `@${d}`).join(" or ");
    return {
      ok: false,
      field: "email",
      message: `Use your college email address (${list}). Personal addresses can't be verified as a current student.`,
    };
  }

  if (!isValidRollNumber(rollNumber, rules.rollNumberPattern)) {
    return {
      ok: false,
      field: "rollNumber",
      message: `That doesn't look like a valid roll number — ${rules.rollNumberHint}.`,
    };
  }

  return { ok: true, email, rollNumber };
}
