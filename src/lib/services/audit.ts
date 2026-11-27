import "server-only";
import { db, schema } from "@/lib/db";
import { logger } from "@/lib/logger";

/** Registra ações administrativas (quem fez o quê e quando). */
export async function audit(user: { id: string; name: string } | null, action: string, entity: string, entityId?: string | null, details?: Record<string, unknown>) {
  try {
    await db.insert(schema.auditLogs).values({ userId: user?.id ?? null, userName: user?.name ?? null, action, entity, entityId: entityId ?? null, details });
  } catch (error) {
    logger.error("audit_failed", { error, action, entity });
  }
}
