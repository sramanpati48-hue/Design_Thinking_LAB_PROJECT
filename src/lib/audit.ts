import "server-only";

import type { Prisma } from "@/generated/prisma/client";

import { db } from "./db";

/**
 * The audit log.
 *
 * Every privileged action writes a row here. The point is not that anyone
 * reads it daily — it is that a listing which vanished can always be traced
 * to the admin who removed it and the report that prompted it. Moderation
 * without a record is indistinguishable from a bug, and later,
 * indistinguishable from abuse.
 *
 * Append-only by convention: nothing in the application updates or deletes
 * these rows. `actorId` is `onDelete: SetNull` rather than `Cascade`, so
 * deleting an admin account does not quietly erase what they did.
 */

/** The actions worth recording. A closed set, so the log stays greppable. */
export type AuditAction =
  | "report.actioned"
  | "report.dismissed"
  | "listing.removed_by_admin"
  | "listing.restored_by_admin"
  | "user.banned"
  | "user.unbanned";

type Client = Prisma.TransactionClient | typeof db;

/**
 * Record one action.
 *
 * Takes an optional transaction client so the log can be written inside the
 * same transaction as the change it describes. That matters: a takedown
 * that commits without its log entry is exactly the case the log exists to
 * cover.
 */
export async function recordAudit(
  client: Client,
  entry: {
    action: AuditAction;
    entity: string;
    entityId: string;
    actorId: string | null;
    meta?: Prisma.InputJsonValue;
  },
): Promise<void> {
  await client.auditLog.create({
    data: {
      action: entry.action,
      entity: entry.entity,
      entityId: entry.entityId,
      actorId: entry.actorId,
      meta: entry.meta,
    },
  });
}
