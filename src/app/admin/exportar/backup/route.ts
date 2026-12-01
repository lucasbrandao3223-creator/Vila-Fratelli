import { ne } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { audit } from "@/lib/services/audit";
import { getSettings, saveSettings } from "@/lib/services/settings";

/**
 * Cópia de segurança (backup) em um arquivo .json: cardápio, configurações, bairros, horários,
 * clientes, endereços, pedidos, avaliações, cupons, promoções e fidelidade.
 * Não inclui senhas, sessões, códigos secretos nem as fotos enviadas pelo painel.
 * Só administradores. Cada download fica registrado.
 */
function withoutSecrets<T extends { passwordHash: string; failedLogins: number; lockedUntil: Date | null }>(u: T) {
  const copy: Partial<T> = { ...u };
  delete copy.passwordHash;
  delete copy.failedLogins;
  delete copy.lockedUntil;
  return copy;
}

export async function GET() {
  const user = await requireStaff("team");
  const [
    settings, categories, sizes, products, productPrices, optionGroups, options, productOptionGroups, neighborhoods, businessHours,
    promotions, coupons, couponRedemptions, loyaltyRewards, loyaltyTransactions, users, addresses, favorites, orders, orderItems,
    orderStatusHistory, reviews, auditLogs,
  ] = await Promise.all([
    db.select().from(schema.settings),
    db.select().from(schema.categories),
    db.select().from(schema.sizes),
    db.select().from(schema.products),
    db.select().from(schema.productPrices),
    db.select().from(schema.optionGroups),
    db.select().from(schema.options),
    db.select().from(schema.productOptionGroups),
    db.select().from(schema.neighborhoods),
    db.select().from(schema.businessHours),
    db.select().from(schema.promotions),
    db.select().from(schema.coupons),
    db.select().from(schema.couponRedemptions),
    db.select().from(schema.loyaltyRewards),
    db.select().from(schema.loyaltyTransactions),
    db.select().from(schema.users),
    db.select().from(schema.addresses),
    db.select().from(schema.favorites),
    db.select().from(schema.orders),
    db.select().from(schema.orderItems),
    db.select().from(schema.orderStatusHistory),
    db.select().from(schema.reviews),
    db.select().from(schema.auditLogs).where(ne(schema.auditLogs.entity, "access")),
  ]);
  const backup = {
    app: "Vila Fratelli",
    format: 1,
    createdAt: new Date().toISOString(),
    note: "Cópia de segurança. Guarde em local seguro: contém dados pessoais de clientes (LGPD). Não inclui senhas nem fotos enviadas pelo painel.",
    tables: {
      settings, categories, sizes, products, productPrices, optionGroups, options, productOptionGroups, neighborhoods, businessHours,
      promotions, coupons, couponRedemptions, loyaltyRewards, loyaltyTransactions,
      // sem senha (hash) e sem controle de bloqueio de login
      users: users.map(withoutSecrets),
      addresses, favorites, orders, orderItems, orderStatusHistory, reviews, auditLogs,
    },
  };
  const s = await getSettings();
  await saveSettings({ meta: { ...s.meta, lastBackupAt: backup.createdAt } });
  await audit(user, "backup_download", "settings", null, { orders: orders.length, products: products.length });
  const stamp = backup.createdAt.slice(0, 10);
  return new Response(JSON.stringify(backup), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="backup-vila-fratelli-${stamp}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
