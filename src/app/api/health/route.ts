import { sql } from "drizzle-orm";
import { db, dbConfig } from "@/lib/db";
import { json } from "@/lib/api";
import { getSettings } from "@/lib/services/settings";

/** Mede uma etapa com limite de tempo, para o diagnóstico nunca travar. */
async function step(fn: () => Promise<unknown>, ms = 8000) {
  const t = Date.now();
  try {
    await Promise.race([fn(), new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
    return `ok ${Date.now() - t}ms`;
  } catch (e) {
    return `erro: ${e instanceof Error ? e.message.slice(0, 160) : "desconhecido"}`;
  }
}

export async function GET(req: Request) {
  // ?deep=1 → diagnóstico detalhado da conexão (sem expor senhas ou endereços)
  if (new URL(req.url).searchParams.get("deep") === "1") {
    return json({
      region: process.env.VERCEL_REGION ?? null,
      pooler: dbConfig.transactionPooler,
      prepare: dbConfig.prepare,
      ssl: dbConfig.ssl,
      max: dbConfig.max,
      simple: await step(() => db.execute(sql`select 1`)),
      param: await step(() => db.execute(sql`select ${1}::int as n`)),
      settings: await step(() => getSettings()),
    });
  }
  try {
    await db.execute(sql`select 1`);
    return json({ ok: true, db: "up" });
  } catch {
    return json({ ok: false, db: "down" }, 503);
  }
}
