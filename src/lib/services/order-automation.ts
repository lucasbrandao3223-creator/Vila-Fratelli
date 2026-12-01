import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { Settings } from "@/lib/settings-schema";
import { nextAutomaticStep, type AutomationOrder } from "@/lib/order-automation-rules";

export { nextAutomaticStep };
import { getSettings } from "./settings";
import { updateOrderStatus } from "./orders";
import { logger } from "@/lib/logger";

/**
 * Avanço automático de status (confirmado → em preparo → saiu para entrega/pronto → entregue).
 *
 * Não há um "relógio" rodando no servidor (a Vercel gratuita não permite tarefas a cada minuto).
 * Em vez disso, sempre que alguém olha um pedido — o cliente na página de acompanhamento
 * (que se atualiza sozinha) ou a equipe no painel — os pedidos com etapa vencida avançam,
 * registrando no histórico o horário em que cada etapa venceu.
 */

const ACTIVE: schema.OrderStatus[] = ["received", "confirmed", "preparing", "out_for_delivery", "ready_for_pickup"];
export const AUTO_NOTE = "Automático";

type Row = AutomationOrder & { id: string };

let lastSweep = 0;

/**
 * Avança os pedidos com etapas vencidas. Sem `orderId`, varre todos os pedidos em andamento
 * (no máximo a cada 15 s por servidor). Nunca lança erro: falhas só vão para o log.
 */
export async function advanceDueOrders(opts: { orderId?: string; settings?: Settings; force?: boolean } = {}) {
  try {
    const s = opts.settings ?? (await getSettings());
    if (!s.automation.enabled) return 0;
    if (!opts.orderId && !opts.force) {
      if (Date.now() - lastSweep < 15_000) return 0;
      lastSweep = Date.now();
    }
    const rows = (await db
      .select({
        id: schema.orders.id,
        status: schema.orders.status,
        fulfillment: schema.orders.fulfillment,
        paymentMethod: schema.orders.paymentMethod,
        paymentStatus: schema.orders.paymentStatus,
        scheduledFor: schema.orders.scheduledFor,
        since: sql<Date>`coalesce((select max(h.created_at) from ${schema.orderStatusHistory} h where h.order_id = ${schema.orders.id} and h.status = ${schema.orders.status}), ${schema.orders.createdAt})`.mapWith(
          (v: string | Date) => new Date(v),
        ),
      })
      .from(schema.orders)
      .where(and(inArray(schema.orders.status, ACTIVE), opts.orderId ? eq(schema.orders.id, opts.orderId) : undefined))
      .limit(200)) as Row[];

    let changed = 0;
    const now = Date.now();
    for (const row of rows) {
      let o = row;
      // Pode vencer mais de uma etapa de uma vez (ex.: ninguém abriu nada por 40 min)
      for (let i = 0; i < 4; i++) {
        const step = nextAutomaticStep(s.automation, o);
        if (!step || step.due.getTime() > now) break;
        const at = new Date(Math.max(step.due.getTime(), o.since.getTime() + 1000)); // mantém a ordem no histórico
        const ok = await updateOrderStatus(o.id, step.status, null, AUTO_NOTE, { expect: o.status, at });
        if (!ok) break; // alguém mudou o pedido ao mesmo tempo
        changed++;
        o = { ...o, status: step.status, since: at };
      }
    }
    if (changed) logger.info("orders_auto_advanced", { changed });
    return changed;
  } catch (error) {
    logger.error("order_automation_failed", { error });
    return 0;
  }
}
