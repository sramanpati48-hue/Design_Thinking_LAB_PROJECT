"use server";

import { revalidatePath } from "next/cache";

import { DEMO } from "@/lib/demo/mode";
import { demoReset } from "@/lib/demo/state";

/**
 * Clear this visitor's demo cart and orders.
 *
 * Guarded on the build flag as well as being unreachable from the UI in a
 * real build: a Server Action is a public endpoint, and the real cart lives
 * in Postgres where this would be meaningless.
 */
export async function resetDemo(): Promise<void> {
  if (!DEMO) return;

  await demoReset();
  revalidatePath("/", "layout");
}
