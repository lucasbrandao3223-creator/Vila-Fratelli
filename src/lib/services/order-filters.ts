import "server-only";
import { and, eq, gte, ilike, inArray, lt, or, type SQL } from "drizzle-orm";
import { schema } from "@/lib/db";
import { STATUS_LABELS } from "./orders";
import { zonedToUtc } from "@/lib/time";
import { onlyDigits } from "@/lib/utils";

/** Filtros da lista de pedidos (busca, status e período) — usados na tela e na exportação. */
export function orderFilters(sp: Record<string, string | undefined>, tz: string, defaultStatus = "ativos") {
  const conds: SQL[] = [];
  const status = sp.status ?? defaultStatus;
  if (status === "ativos") conds.push(inArray(schema.orders.status, ["received", "confirmed", "preparing", "out_for_delivery", "ready_for_pickup"]));
  else if (status !== "todos" && status in STATUS_LABELS) conds.push(eq(schema.orders.status, status as schema.OrderStatus));
  const q = (sp.q ?? "").trim().slice(0, 80);
  if (q) {
    const n = Number(q.replace(/^#/, ""));
    const digits = onlyDigits(q);
    const or_: SQL[] = [ilike(schema.orders.customerName, `%${q.replace(/[%_]/g, "")}%`)];
    if (Number.isInteger(n) && n > 0 && n < 2 ** 31) or_.push(eq(schema.orders.number, n));
    if (digits.length >= 4) or_.push(ilike(schema.orders.customerPhone, `%${digits}%`));
    conds.push(or(...or_)!);
  }
  const parseDay = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v.split("-").map(Number) : null);
  const from = parseDay(sp.de);
  const to = parseDay(sp.ate);
  if (from) conds.push(gte(schema.orders.createdAt, zonedToUtc(from[0]!, from[1]!, from[2]!, 0, 0, tz)));
  if (to) conds.push(lt(schema.orders.createdAt, new Date(zonedToUtc(to[0]!, to[1]!, to[2]!, 0, 0, tz).getTime() + 86_400_000)));
  return { status, where: conds.length ? and(...conds) : undefined };
}
