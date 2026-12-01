import "server-only";
import { sql } from "drizzle-orm";
import * as webpush from "web-push";
import { db } from "@/lib/db";
import { SITE_URL } from "@/lib/env";
import { logger } from "@/lib/logger";
import { appSecret, ensureRuntimeTables } from "./runtime-tables";

/**
 * Notificações no celular/computador da equipe (Web Push), mesmo com o site fechado.
 * As chaves VAPID vêm das variáveis VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY ou são geradas e
 * guardadas no banco na primeira vez — não é preciso configurar nada.
 */
async function vapid() {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) return { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  const pair = await appSecret("vapid", () => JSON.stringify(webpush.generateVAPIDKeys()));
  return JSON.parse(pair) as { publicKey: string; privateKey: string };
}

export async function pushPublicKey() {
  return (await vapid()).publicKey;
}

export async function savePushSubscription(userId: string, sub: { endpoint: string; keys: { p256dh: string; auth: string } }, userAgent: string) {
  await ensureRuntimeTables();
  await db.execute(sql`insert into push_subscriptions (endpoint, user_id, p256dh, auth, user_agent) values (${sub.endpoint}, ${userId}, ${sub.keys.p256dh}, ${sub.keys.auth}, ${userAgent.slice(0, 200)})
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, user_agent = excluded.user_agent`);
}

export async function removePushSubscription(endpoint: string) {
  await ensureRuntimeTables();
  await db.execute(sql`delete from push_subscriptions where endpoint = ${endpoint}`);
}

export async function countPushSubscriptions(userId: string) {
  await ensureRuntimeTables();
  const { rows } = await db.execute<{ n: number }>(sql`select count(*)::int as n from push_subscriptions where user_id = ${userId}`);
  return Number(rows[0]?.n ?? 0);
}

/** Envia para todos os aparelhos da equipe com permissão de ver pedidos. Nunca lança erro. */
export async function notifyStaff(payload: { title: string; body: string; url: string; tag?: string }) {
  try {
    await ensureRuntimeTables();
    const { rows } = await db.execute<{ endpoint: string; p256dh: string; auth: string }>(
      sql`select s.endpoint, s.p256dh, s.auth from push_subscriptions s join users u on u.id = s.user_id where u.active and u.role in ('attendant','manager','admin')`,
    );
    if (!rows.length) return 0;
    const keys = await vapid();
    webpush.setVapidDetails(SITE_URL.startsWith("https") ? SITE_URL : "mailto:contato@exemplo.com", keys.publicKey, keys.privateKey);
    const body = JSON.stringify(payload);
    let sent = 0;
    await Promise.all(
      rows.map(async (r) => {
        try {
          await webpush.sendNotification({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } }, body, { TTL: 600, urgency: "high" });
          sent++;
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) await removePushSubscription(r.endpoint); // aparelho saiu/desinstalou
          else logger.warn("push_failed", { code });
        }
      }),
    );
    return sent;
  } catch (error) {
    logger.error("push_notify_failed", { error });
    return 0;
  }
}
