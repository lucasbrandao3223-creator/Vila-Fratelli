import "server-only";
import { and, desc, gte, lt, ne, notInArray, sql, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { zonedParts, zonedToUtc } from "@/lib/time";

export type Period = "hoje" | "7d" | "30d" | "mes";
export const PERIOD_LABELS: Record<Period, string> = { hoje: "Hoje", "7d": "Últimos 7 dias", "30d": "Últimos 30 dias", mes: "Este mês" };

export function periodRange(p: Period, tz: string) {
  const now = new Date();
  const t = zonedParts(now, tz);
  const startToday = zonedToUtc(t.year, t.month, t.day, 0, 0, tz);
  const start =
    p === "hoje"
      ? startToday
      : p === "7d"
        ? new Date(startToday.getTime() - 6 * 86_400_000)
        : p === "30d"
          ? new Date(startToday.getTime() - 29 * 86_400_000)
          : zonedToUtc(t.year, t.month, 1, 0, 0, tz);
  return { start, end: now };
}

export async function getDashboard(p: Period, tz: string) {
  const { start, end } = periodRange(p, tz);
  const inRange = and(gte(schema.orders.createdAt, start), lt(schema.orders.createdAt, end));
  const valid = and(inRange, ne(schema.orders.status, "canceled"));
  const [totals, canceled, pending, top, daily, byPayment, byFulfillment, newCustomers, recent] = await Promise.all([
    db.select({ revenue: sql<number>`coalesce(sum(${schema.orders.totalCents}),0)::int`, count: sql<number>`count(*)::int` }).from(schema.orders).where(valid),
    db.select({ n: sql<number>`count(*)::int` }).from(schema.orders).where(and(inRange, eq(schema.orders.status, "canceled"))),
    db.select({ n: sql<number>`count(*)::int` }).from(schema.orders).where(notInArray(schema.orders.status, ["delivered", "canceled"])),
    db
      .select({ name: schema.orderItems.name, qty: sql<number>`sum(${schema.orderItems.quantity})::int`, revenue: sql<number>`sum(${schema.orderItems.totalCents})::int` })
      .from(schema.orderItems)
      .innerJoin(schema.orders, eq(schema.orders.id, schema.orderItems.orderId))
      .where(valid)
      .groupBy(schema.orderItems.name)
      .orderBy(desc(sql`sum(${schema.orderItems.quantity})`))
      .limit(8),
    db
      .select({
        day: sql<string>`to_char(${schema.orders.createdAt} at time zone ${sql.raw(`'${tz.replace(/[^A-Za-z_/+-]/g, "")}'`)}, 'YYYY-MM-DD')`,
        revenue: sql<number>`sum(${schema.orders.totalCents})::int`,
        count: sql<number>`count(*)::int`,
      })
      .from(schema.orders)
      .where(valid)
      .groupBy(sql`1`)
      .orderBy(sql`1`),
    db.select({ key: schema.orders.paymentMethod, n: sql<number>`count(*)::int`, total: sql<number>`sum(${schema.orders.totalCents})::int` }).from(schema.orders).where(valid).groupBy(schema.orders.paymentMethod),
    db.select({ key: schema.orders.fulfillment, n: sql<number>`count(*)::int` }).from(schema.orders).where(valid).groupBy(schema.orders.fulfillment),
    db.select({ n: sql<number>`count(*)::int` }).from(schema.users).where(and(eq(schema.users.role, "customer"), gte(schema.users.createdAt, start))),
    db.select().from(schema.orders).where(notInArray(schema.orders.status, ["delivered", "canceled"])).orderBy(desc(schema.orders.createdAt)).limit(8),
  ]);
  const revenue = Number(totals[0]?.revenue ?? 0);
  const count = Number(totals[0]?.count ?? 0);

  // série diária completa (dias sem pedido = 0)
  const days: { day: string; revenue: number; count: number }[] = [];
  const map = new Map(daily.map((d) => [d.day, d]));
  for (let t = start.getTime(); t <= end.getTime(); t += 86_400_000) {
    const z = zonedParts(new Date(t), tz);
    const key = `${z.year}-${String(z.month).padStart(2, "0")}-${String(z.day).padStart(2, "0")}`;
    if (days.some((d) => d.day === key)) continue;
    days.push({ day: key, revenue: Number(map.get(key)?.revenue ?? 0), count: Number(map.get(key)?.count ?? 0) });
  }
  return {
    revenue,
    count,
    avgTicket: count ? Math.round(revenue / count) : 0,
    canceled: Number(canceled[0]?.n ?? 0),
    pending: Number(pending[0]?.n ?? 0),
    newCustomers: Number(newCustomers[0]?.n ?? 0),
    top,
    days,
    byPayment,
    byFulfillment,
    recent,
  };
}
