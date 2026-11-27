import "server-only";
import { and, asc, desc, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import { db, schema, type Tx } from "@/lib/db";
import { getSettings } from "./settings";

type Executor = typeof db | Tx;

/** Expira pontos vencidos (lançamento "expire") — chamado de forma preguiçosa ao consultar o saldo. */
export async function expirePoints(userId: string, ex: Executor = db) {
  const now = new Date();
  const expired = await ex
    .select()
    .from(schema.loyaltyTransactions)
    .where(and(eq(schema.loyaltyTransactions.userId, userId), eq(schema.loyaltyTransactions.type, "earn"), gt(schema.loyaltyTransactions.remaining, 0), lt(schema.loyaltyTransactions.expiresAt, now)));
  for (const row of expired) {
    await ex.update(schema.loyaltyTransactions).set({ remaining: 0 }).where(eq(schema.loyaltyTransactions.id, row.id));
    await ex.insert(schema.loyaltyTransactions).values({ userId, type: "expire", points: -row.remaining, description: "Pontos expirados" });
  }
}

export async function getBalance(userId: string, ex: Executor = db) {
  await expirePoints(userId, ex);
  const [row] = await ex
    .select({ total: sql<number>`coalesce(sum(${schema.loyaltyTransactions.remaining}), 0)::int` })
    .from(schema.loyaltyTransactions)
    .where(
      and(
        eq(schema.loyaltyTransactions.userId, userId),
        eq(schema.loyaltyTransactions.type, "earn"),
        or(isNull(schema.loyaltyTransactions.expiresAt), gt(schema.loyaltyTransactions.expiresAt, new Date())),
      ),
    );
  return Number(row?.total ?? 0);
}

export async function getLoyaltySummary(userId: string) {
  const [balance, history, rewards, expiring] = await Promise.all([
    getBalance(userId),
    db.select().from(schema.loyaltyTransactions).where(eq(schema.loyaltyTransactions.userId, userId)).orderBy(desc(schema.loyaltyTransactions.createdAt)).limit(50),
    db.select().from(schema.loyaltyRewards).where(eq(schema.loyaltyRewards.active, true)).orderBy(asc(schema.loyaltyRewards.pointsCost)),
    db
      .select({ points: schema.loyaltyTransactions.remaining, expiresAt: schema.loyaltyTransactions.expiresAt })
      .from(schema.loyaltyTransactions)
      .where(and(eq(schema.loyaltyTransactions.userId, userId), eq(schema.loyaltyTransactions.type, "earn"), gt(schema.loyaltyTransactions.remaining, 0)))
      .orderBy(asc(schema.loyaltyTransactions.expiresAt))
      .limit(1),
  ]);
  return { balance, history, rewards, nextExpiry: expiring[0] ?? null };
}

/** Consome pontos em ordem FIFO (os que vencem primeiro). Deve rodar dentro de uma transação. */
export async function redeemPoints(tx: Tx, userId: string, points: number, orderId: string, description: string) {
  const rows = await tx
    .select()
    .from(schema.loyaltyTransactions)
    .where(
      and(
        eq(schema.loyaltyTransactions.userId, userId),
        eq(schema.loyaltyTransactions.type, "earn"),
        gt(schema.loyaltyTransactions.remaining, 0),
        or(isNull(schema.loyaltyTransactions.expiresAt), gt(schema.loyaltyTransactions.expiresAt, new Date())),
      ),
    )
    .orderBy(sql`${schema.loyaltyTransactions.expiresAt} asc nulls last`, asc(schema.loyaltyTransactions.createdAt))
    .for("update");
  const available = rows.reduce((a, r) => a + r.remaining, 0);
  if (available < points) throw new LoyaltyError("Saldo de pontos insuficiente.");
  let left = points;
  for (const r of rows) {
    if (left <= 0) break;
    const take = Math.min(r.remaining, left);
    await tx.update(schema.loyaltyTransactions).set({ remaining: r.remaining - take }).where(eq(schema.loyaltyTransactions.id, r.id));
    left -= take;
  }
  await tx.insert(schema.loyaltyTransactions).values({ userId, type: "redeem", points: -points, orderId, description });
}

export class LoyaltyError extends Error {}

export async function creditPoints(userId: string, points: number, description: string, opts: { orderId?: string; type?: "earn" | "adjust"; ex?: Executor } = {}) {
  if (points <= 0) return;
  const s = await getSettings();
  const expiresAt = s.loyalty.expireDays > 0 ? new Date(Date.now() + s.loyalty.expireDays * 86_400_000) : null;
  await (opts.ex ?? db).insert(schema.loyaltyTransactions).values({
    userId,
    type: "earn",
    points,
    remaining: points,
    expiresAt,
    orderId: opts.orderId,
    description,
  });
}

/** Credita pontos quando o pedido é entregue (uma única vez). */
export async function awardOrderPoints(orderId: string) {
  const s = await getSettings();
  if (!s.loyalty.enabled) return 0;
  const order = await db.query.orders.findFirst({ where: eq(schema.orders.id, orderId) });
  if (!order || !order.userId || order.loyaltyPointsEarned > 0 || order.status !== "delivered") return 0;
  const base = Math.max(0, order.subtotalCents - order.discountCents);
  if (base < s.loyalty.minOrderCents) return 0;
  const points = Math.floor((base / 100) * s.loyalty.pointsPerReal);
  if (points <= 0) return 0;
  return db.transaction(async (tx) => {
    const upd = await tx
      .update(schema.orders)
      .set({ loyaltyPointsEarned: points })
      .where(and(eq(schema.orders.id, orderId), eq(schema.orders.loyaltyPointsEarned, 0)))
      .returning({ id: schema.orders.id });
    if (!upd.length) return 0;
    await creditPoints(order.userId!, points, `Pedido #${order.number}`, { orderId, ex: tx });
    return points;
  });
}

/** Pedido cancelado: estorna pontos gastos e remove pontos ganhos não utilizados. */
export async function reverseOrderPoints(orderId: string) {
  const order = await db.query.orders.findFirst({ where: eq(schema.orders.id, orderId) });
  if (!order?.userId) return;
  await db.transaction(async (tx) => {
    if (order.loyaltyPointsSpent > 0) {
      const upd = await tx.update(schema.orders).set({ loyaltyPointsSpent: 0 }).where(and(eq(schema.orders.id, orderId), gt(schema.orders.loyaltyPointsSpent, 0))).returning({ id: schema.orders.id });
      if (upd.length) await creditPoints(order.userId!, order.loyaltyPointsSpent, `Estorno — pedido #${order.number} cancelado`, { orderId, type: "adjust", ex: tx });
    }
    if (order.loyaltyPointsEarned > 0) {
      const earned = await tx
        .select()
        .from(schema.loyaltyTransactions)
        .where(and(eq(schema.loyaltyTransactions.orderId, orderId), eq(schema.loyaltyTransactions.type, "earn"), gt(schema.loyaltyTransactions.remaining, 0)));
      for (const e of earned) {
        if (e.description.startsWith("Estorno")) continue;
        await tx.update(schema.loyaltyTransactions).set({ remaining: 0 }).where(eq(schema.loyaltyTransactions.id, e.id));
        await tx.insert(schema.loyaltyTransactions).values({ userId: order.userId!, type: "reverse", points: -e.remaining, orderId, description: `Pedido #${order.number} cancelado` });
      }
      await tx.update(schema.orders).set({ loyaltyPointsEarned: 0 }).where(eq(schema.orders.id, orderId));
    }
  });
}
