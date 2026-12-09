import "server-only";
import { env } from "./env";
import type { CampusRules } from "./campus";

/**
 * The campus gate's configuration, in a shape safe to hand to a Client
 * Component. These values are not secret — they are printed on the
 * sign-up form — but `env` itself is `server-only`, so this is the seam.
 */
export type PublicCampusRules = CampusRules & {
  departments: readonly string[];
  pickupAreas: readonly string[];
};

export function getCampusRules(): PublicCampusRules {
  return {
    domains: env.CAMPUS_EMAIL_DOMAINS,
    rollNumberPattern: env.CAMPUS_ROLL_NUMBER_PATTERN,
    rollNumberHint: env.CAMPUS_ROLL_NUMBER_HINT,
    departments: env.CAMPUS_DEPARTMENTS,
    pickupAreas: env.CAMPUS_PICKUP_AREAS,
  };
}
