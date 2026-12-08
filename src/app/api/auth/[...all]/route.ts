import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/lib/auth";

/**
 * Better Auth mounts its whole surface — sign-up, sign-in, OTP, sign-out,
 * session — under this one catch-all route.
 */
export const { GET, POST } = toNextJsHandler(auth);
