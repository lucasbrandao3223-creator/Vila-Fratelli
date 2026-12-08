import { sql, lt } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { json } from "@/lib/api";
import { pruneRateLimits } from "@/lib/auth/rate-limit";
import { pruneAccessLogs } from "@/lib/services/audit";
import { pruneSiteStats } from "@/lib/services/site-stats";
import { advanceDueOrders } from "@/lib/services/order-automation";
import { logger } from "@/lib/logger";

/**
 * Tarefa diária (agendada em vercel.json). Mantém o banco ativo — o Supabase gratuito
 * pausa projetos sem uso por 7 dias — e faz limpezas de rotina.
 * Se a variável CRON_SECRET existir, só a Vercel (que a envia automaticamente) consegue chamar.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return json({ ok: false }, 401);
  const done: Record<string, string> = {};
  const step = async (name: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
      done[name] = "ok";
    } catch (error) {
      done[name] = "erro";
      logger.error("cron_step_failed", { name, error });
    }
  };
  await step("db", () => db.execute(sql`select 1`));
  await step("orders", () => advanceDueOrders());
  await step("rateLimits", () => pruneRateLimits());
  await step("accessLogs", () => pruneAccessLogs());
  await step("siteStats", () => pruneSiteStats());
  await step("sessions", () => db.delete(schema.sessions).where(lt(schema.sessions.expiresAt, new Date())));
  await step("resetTokens", () => db.delete(schema.passwordResetTokens).where(lt(schema.passwordResetTokens.expiresAt, new Date(Date.now() - 86_400_000))));
  logger.info("cron_daily", done);
  return json({ ok: true, ...done });
}
