import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

/**
 * Limite de tentativas em janela fixa, persistido no banco (funciona com várias instâncias).
 * Retorna ok=false quando o limite foi excedido.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number) {
  const { rows } = await db.execute<{ count: number; window_start: Date }>(sql`
    INSERT INTO rate_limits (key, count, window_start) VALUES (${key}, 1, now())
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSeconds}) THEN 1 ELSE rate_limits.count + 1 END,
      window_start = CASE WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSeconds}) THEN now() ELSE rate_limits.window_start END
    RETURNING count, window_start`);
  const row = rows[0]!;
  row.count = Number(row.count);
  const retryAfter = Math.max(0, Math.ceil((new Date(row.window_start).getTime() + windowSeconds * 1000 - Date.now()) / 1000));
  return { ok: row.count <= limit, remaining: Math.max(0, limit - row.count), retryAfter };
}

export async function resetRateLimit(key: string) {
  await db.execute(sql`DELETE FROM rate_limits WHERE key = ${key}`);
}

/** Limpeza periódica (chamada de forma oportunista). */
export async function pruneRateLimits() {
  await db.execute(sql`DELETE FROM rate_limits WHERE window_start < now() - interval '1 day'`);
}
