import { db } from "./db";

// Audit trail for financial / sensitive actions (spec §2.6, §9).
export async function logAudit(entry: {
  action: string;
  entity?: string;
  entityId?: string;
  detail?: string;
  userName?: string;
}) {
  try {
    await db.auditLog.create({
      data: {
        action: entry.action,
        entity: entry.entity,
        entityId: entry.entityId,
        detail: entry.detail,
        userName: entry.userName ?? "system",
      },
    });
  } catch {
    // never let audit logging break a business action
  }
}
