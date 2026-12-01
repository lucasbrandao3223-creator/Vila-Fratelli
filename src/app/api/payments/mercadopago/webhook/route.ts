import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getPayment, mercadoPagoConfigured, verifyWebhookSignature } from "@/lib/payments/mercadopago";
import { json } from "@/lib/api";
import { logger } from "@/lib/logger";
import { advanceDueOrders } from "@/lib/services/order-automation";

/** Webhook do Mercado Pago: confirma pagamentos consultando a API (nunca confia só no corpo recebido). */
export async function POST(req: Request) {
  if (!mercadoPagoConfigured()) return json({ ok: false }, 404);
  const url = new URL(req.url);
  let body: { type?: string; data?: { id?: string | number } } = {};
  try {
    body = await req.json();
  } catch {}
  const dataId = String(url.searchParams.get("data.id") ?? body.data?.id ?? "");
  if (!dataId || !/^\d+$/.test(dataId)) return json({ ok: true });
  if (!verifyWebhookSignature(req.headers, dataId)) {
    logger.warn("mp_webhook_bad_signature");
    return json({ ok: false }, 401);
  }
  if ((body.type ?? url.searchParams.get("type")) !== "payment") return json({ ok: true });
  try {
    const p = await getPayment(dataId);
    if (!p.external_reference) return json({ ok: true });
    const order = await db.query.orders.findFirst({ where: eq(schema.orders.id, p.external_reference) });
    if (!order) return json({ ok: true });
    const amountOk = Math.round(p.transaction_amount * 100) === order.totalCents;
    const status = p.status === "approved" && amountOk ? "paid" : p.status === "rejected" || p.status === "cancelled" ? "failed" : p.status === "refunded" ? "refunded" : null;
    if (status) await db.update(schema.orders).set({ paymentStatus: status, paymentReference: String(p.id), updatedAt: new Date() }).where(eq(schema.orders.id, order.id));
    if (status === "paid") await advanceDueOrders({ orderId: order.id }); // pago → confirmação automática
    if (p.status === "approved" && !amountOk) logger.error("mp_amount_mismatch", { orderId: order.id });
  } catch (error) {
    logger.error("mp_webhook_failed", { error });
    return json({ ok: false }, 500);
  }
  return json({ ok: true });
}
