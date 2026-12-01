import "server-only";
import { and, eq, lt } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { clientIp, userAgent } from "@/lib/auth/request";
import { logger } from "@/lib/logger";

/** Registra ações administrativas (quem fez o quê e quando). */
export async function audit(user: { id: string; name: string } | null, action: string, entity: string, entityId?: string | null, details?: Record<string, unknown>) {
  try {
    await db.insert(schema.auditLogs).values({ userId: user?.id ?? null, userName: user?.name ?? null, action, entity, entityId: entityId ?? null, details });
  } catch (error) {
    logger.error("audit_failed", { error, action, entity });
  }
}

/** Por quanto tempo guardamos os registros de acesso: o Marco Civil (Lei 12.965/2014, art. 15) exige no mínimo 6 meses. */
export const ACCESS_LOG_DAYS = 190;

/**
 * Registro de acesso (data, hora, IP e navegador) das ações importantes de clientes:
 * login, cadastro, troca de senha, pedido e avaliação. Guardado por ~6 meses e depois apagado.
 */
export async function logAccess(action: string, user: { id: string; name?: string } | null, entityId?: string | null) {
  try {
    const [ip, ua] = await Promise.all([clientIp(), userAgent()]);
    await db.insert(schema.auditLogs).values({ userId: user?.id ?? null, userName: user?.name ?? null, action, entity: "access", entityId: entityId ?? null, details: { ip, ua } });
  } catch (error) {
    logger.error("access_log_failed", { error, action });
  }
}

export async function pruneAccessLogs() {
  await db.delete(schema.auditLogs).where(and(eq(schema.auditLogs.entity, "access"), lt(schema.auditLogs.createdAt, new Date(Date.now() - ACCESS_LOG_DAYS * 86_400_000))));
}
