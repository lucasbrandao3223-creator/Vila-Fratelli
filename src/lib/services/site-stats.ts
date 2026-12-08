import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { sha256 } from "@/lib/auth/crypto";
import { zonedParts } from "@/lib/time";
import { appSecret, ensureRuntimeTables } from "./runtime-tables";

/**
 * Contagem de visitas própria, sem cookies e sem guardar dados pessoais:
 * - visualizações por página e por dia (só números);
 * - visitantes únicos do dia por um código embaralhado (IP + navegador + segredo + data) que muda todo dia
 *   e não permite descobrir quem é a pessoa. Nada disso vai para terceiros.
 */
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|lighthouse|headless|curl|wget|python|node-fetch|axios/i;
const KEEP_DAYS = 400;

export function dayKey(date: Date, tz: string) {
  const p = zonedParts(date, tz);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** Agrupa páginas parecidas: o link secreto de cada pedido vira só "/pedido". */
export function normalizePath(raw: string) {
  let path = raw.split(/[?#]/)[0] || "/";
  if (!path.startsWith("/") || path.length > 120) return null;
  if (/^\/(admin|api|_next|manutencao)(\/|$)/.test(path)) return null;
  path = path.replace(/\/+$/, "") || "/";
  if (path.startsWith("/pedido/")) return "/pedido";
  if (path.startsWith("/conta/")) return "/conta";
  return /^[a-z0-9\-/]*$/i.test(path) ? path : null;
}

export async function recordPageView(input: { path: string; ip: string; ua: string; tz: string }) {
  if (!input.ua || BOT.test(input.ua)) return;
  const path = normalizePath(input.path);
  if (!path) return;
  await ensureRuntimeTables();
  const day = dayKey(new Date(), input.tz);
  const visitor = sha256(`${await appSecret("visits-salt")}|${day}|${input.ip}|${input.ua}`).slice(0, 32);
  await db.execute(sql`insert into site_page_views (day, path, views) values (${day}, ${path}, 1) on conflict (day, path) do update set views = site_page_views.views + 1`);
  await db.execute(sql`insert into site_daily_visitors (day, visitor) values (${day}, ${visitor}) on conflict do nothing`);
}

export async function pruneSiteStats() {
  await ensureRuntimeTables();
  await db.execute(sql`delete from site_page_views where day < current_date - ${KEEP_DAYS}::int`);
  // os códigos de visitante só servem para contar o dia: depois de 2 dias ficam só os totais
  await db.execute(sql`insert into site_page_views (day, path, views)
    select day, '#visitantes', count(*)::int from site_daily_visitors where day < current_date - 2 group by day
    on conflict (day, path) do update set views = excluded.views`);
  await db.execute(sql`delete from site_daily_visitors where day < current_date - 2`);
}

export type SiteStats = { visitors: number; views: number; topPages: { path: string; views: number }[]; topProducts: { path: string; views: number }[] };

/** Totais de um período (datas no formato AAAA-MM-DD, no fuso da loja). */
export async function getSiteStats(fromDay: string): Promise<SiteStats> {
  await ensureRuntimeTables();
  const [v, recent, pages] = await Promise.all([
    db.execute<{ n: number }>(sql`select coalesce(sum(views),0)::int as n from site_page_views where day >= ${fromDay}::date and path = '#visitantes'`),
    db.execute<{ n: number }>(sql`select count(*)::int as n from site_daily_visitors where day >= ${fromDay}::date`),
    db.execute<{ path: string; views: number }>(sql`select path, sum(views)::int as views from site_page_views where day >= ${fromDay}::date and path <> '#visitantes' group by path order by 2 desc`),
  ]);
  const rows = pages.rows.map((r) => ({ path: r.path, views: Number(r.views) }));
  return {
    visitors: Number(v.rows[0]?.n ?? 0) + Number(recent.rows[0]?.n ?? 0),
    views: rows.reduce((a, r) => a + r.views, 0),
    topPages: rows.filter((r) => !r.path.startsWith("/cardapio/")).slice(0, 6),
    topProducts: rows.filter((r) => r.path.startsWith("/cardapio/")).slice(0, 6),
  };
}
