import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { SITE_URL } from "@/lib/env";
import { appSecret } from "./runtime-tables";
import { logger } from "@/lib/logger";

/** Código secreto da rota /api/cron/pedidos (CRON_SECRET, se existir; senão, gerado e guardado no banco). */
export async function cronToken() {
  return process.env.CRON_SECRET || appSecret("cron_orders");
}
export async function clockUrl() {
  return `${SITE_URL}/api/cron/pedidos?token=${encodeURIComponent(await cronToken())}`;
}

const JOB = "vila-fratelli-pedidos";

/** Situação do relógio no Supabase (pg_cron). */
export async function clockStatus(): Promise<{ active: boolean; lastRun?: string; lastStatus?: string } | null> {
  try {
    const { rows } = await db.execute<{ active: boolean; jobid: number }>(sql`select active, jobid from cron.job where jobname = ${JOB}`);
    if (!rows[0]) return { active: false };
    const last = await db.execute<{ status: string; start_time: Date }>(sql`select status, start_time from cron.job_run_details where jobid = ${rows[0].jobid} order by start_time desc limit 1`);
    return { active: rows[0].active, lastRun: last.rows[0]?.start_time ? new Date(last.rows[0].start_time).toISOString() : undefined, lastStatus: last.rows[0]?.status };
  } catch {
    return null; // pg_cron ainda não ativado neste banco
  }
}

/** Liga o agendador do Supabase (pg_cron + pg_net) para chamar o site a cada minuto. */
export async function enableSupabaseClock() {
  if (!SITE_URL.startsWith("https://")) throw new Error("O site precisa estar publicado com https (SITE_URL).");
  const url = await clockUrl();
  try {
    await db.execute(sql.raw("create extension if not exists pg_cron"));
    await db.execute(sql.raw("create extension if not exists pg_net"));
    await db.execute(sql`select cron.schedule(${JOB}, '* * * * *', ${`select net.http_get(url := '${url.replace(/'/g, "''")}', timeout_milliseconds := 20000)`})`);
  } catch (e) {
    logger.error("clock_enable_failed", { error: e });
    throw new Error("O banco não permitiu ativar o agendador automaticamente.");
  }
}

export async function disableSupabaseClock() {
  try {
    await db.execute(sql`select cron.unschedule(${JOB})`);
  } catch {}
}
