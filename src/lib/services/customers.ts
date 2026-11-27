import "server-only";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { destroyAllSessions } from "@/lib/auth/session";
import { hashPassword, randomToken } from "@/lib/auth/crypto";

export async function isFavorite(userId: string, productId: string) {
  const r = await db.query.favorites.findFirst({ where: and(eq(schema.favorites.userId, userId), eq(schema.favorites.productId, productId)) });
  return !!r;
}

export async function toggleFavorite(userId: string, productId: string) {
  if (await isFavorite(userId, productId)) {
    await db.delete(schema.favorites).where(and(eq(schema.favorites.userId, userId), eq(schema.favorites.productId, productId)));
    return false;
  }
  const p = await db.query.products.findFirst({ where: eq(schema.products.id, productId) });
  if (!p) throw new Error("Produto não encontrado.");
  await db.insert(schema.favorites).values({ userId, productId }).onConflictDoNothing();
  return true;
}

export async function favoriteProductIds(userId: string) {
  const rows = await db.select({ id: schema.favorites.productId }).from(schema.favorites).where(eq(schema.favorites.userId, userId));
  return rows.map((r) => r.id);
}

export async function userOrders(userId: string, limit = 50) {
  const orders = await db.select().from(schema.orders).where(eq(schema.orders.userId, userId)).orderBy(desc(schema.orders.createdAt)).limit(limit);
  const items = orders.length ? await db.select().from(schema.orderItems).where(inArray(schema.orderItems.orderId, orders.map((o) => o.id))) : [];
  return orders.map((o) => ({ ...o, items: items.filter((i) => i.orderId === o.id) }));
}

export async function userAddresses(userId: string) {
  return db.select().from(schema.addresses).where(eq(schema.addresses.userId, userId)).orderBy(desc(schema.addresses.isDefault), desc(schema.addresses.createdAt));
}

/** LGPD: exportação dos dados pessoais do titular. */
export async function exportUserData(userId: string) {
  const [user, addresses, orders, favorites, loyalty, reviews] = await Promise.all([
    db.query.users.findFirst({ where: eq(schema.users.id, userId), columns: { passwordHash: false, failedLogins: false, lockedUntil: false } }),
    userAddresses(userId),
    userOrders(userId, 1000),
    db.select().from(schema.favorites).where(eq(schema.favorites.userId, userId)),
    db.select().from(schema.loyaltyTransactions).where(eq(schema.loyaltyTransactions.userId, userId)),
    db.select().from(schema.reviews).where(eq(schema.reviews.userId, userId)),
  ]);
  return { exportedAt: new Date().toISOString(), user, addresses, orders, favorites, loyalty, reviews };
}

/**
 * LGPD: exclusão da conta. Dados pessoais são anonimizados; os pedidos permanecem
 * (sem identificação) por obrigação fiscal/contábil.
 */
export async function anonymizeUser(userId: string) {
  await db.transaction(async (tx) => {
    await tx.update(schema.orders).set({ customerName: "Cliente removido", customerPhone: "00000000000", customerEmail: null, street: null, addressNumber: null, complement: null, reference: null, cep: null }).where(eq(schema.orders.userId, userId));
    await tx.update(schema.reviews).set({ displayName: "Cliente" }).where(eq(schema.reviews.userId, userId));
    await tx.delete(schema.addresses).where(eq(schema.addresses.userId, userId));
    await tx.delete(schema.favorites).where(eq(schema.favorites.userId, userId));
    await tx
      .update(schema.users)
      .set({
        name: "Conta excluída",
        email: `removido-${randomToken(8)}@anonimo.invalid`,
        phone: null,
        passwordHash: await hashPassword(randomToken(32)),
        active: false,
        marketingOptIn: false,
        preferences: {},
        anonymizedAt: new Date(),
      })
      .where(eq(schema.users.id, userId));
  });
  await destroyAllSessions(userId);
}

export async function customerStats(userId: string) {
  const [r] = await db
    .select({ count: sql<number>`count(*)::int`, total: sql<number>`coalesce(sum(${schema.orders.totalCents}),0)::int` })
    .from(schema.orders)
    .where(and(eq(schema.orders.userId, userId), sql`${schema.orders.status} <> 'canceled'`));
  return { orders: Number(r?.count ?? 0), spentCents: Number(r?.total ?? 0) };
}
