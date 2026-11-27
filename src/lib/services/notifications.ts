import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getSettings } from "./settings";
import { sendEmail } from "./email";
import { SITE_URL } from "@/lib/env";
import { logger } from "@/lib/logger";
import { formatMoney } from "@/lib/utils";

const STATUS_TEXT: Record<schema.OrderStatus, string> = {
  received: "recebido",
  confirmed: "confirmado",
  preparing: "em preparação",
  out_for_delivery: "saiu para entrega",
  ready_for_pickup: "pronto para retirada",
  delivered: "entregue",
  canceled: "cancelado",
};

export function whatsappCloudConfigured() {
  return !!process.env.WHATSAPP_CLOUD_TOKEN && !!process.env.WHATSAPP_PHONE_NUMBER_ID;
}

/**
 * Envia mensagem de template pela WhatsApp Business Cloud API (Meta).
 * Mensagens iniciadas pela empresa exigem template aprovado; o template padrão esperado tem
 * 3 parâmetros no corpo: {{1}} nome, {{2}} número do pedido, {{3}} status.
 */
async function sendWhatsappTemplate(toDigits: string, params: string[]) {
  const id = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const res = await fetch(`https://graph.facebook.com/v21.0/${id}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_CLOUD_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: toDigits.startsWith("55") ? toDigits : `55${toDigits}`,
      type: "template",
      template: {
        name: process.env.WHATSAPP_TEMPLATE_STATUS ?? "pedido_status",
        language: { code: process.env.WHATSAPP_TEMPLATE_LANG ?? "pt_BR" },
        components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }],
      },
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`WhatsApp API ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

async function record(n: typeof schema.notifications.$inferInsert) {
  await db.insert(schema.notifications).values(n);
}

/** Notificações automáticas (WhatsApp oficial e e-mail), quando configuradas. Nunca derruba o fluxo do pedido. */
export async function notifyOrderEvent(orderId: string, event: "created" | "status") {
  const [settings, order] = await Promise.all([getSettings(), db.query.orders.findFirst({ where: eq(schema.orders.id, orderId) })]);
  if (!order) return;
  const trackingUrl = `${SITE_URL}/pedido/${order.publicToken}`;
  const firstName = order.customerName.split(" ")[0] ?? order.customerName;

  if (settings.notifications.whatsappAutoStatus && whatsappCloudConfigured()) {
    try {
      await sendWhatsappTemplate(order.customerPhone, [firstName, String(order.number), STATUS_TEXT[order.status]]);
      await record({ channel: "whatsapp", recipient: order.customerPhone, template: `status:${order.status}`, orderId, status: "sent" });
    } catch (e) {
      logger.error("whatsapp_failed", { error: e, orderId });
      await record({ channel: "whatsapp", recipient: order.customerPhone, template: `status:${order.status}`, orderId, status: "failed", error: String(e).slice(0, 500) });
    }
  }

  if (order.customerEmail && settings.notifications.emailOrderConfirmation && (event === "created" || ["out_for_delivery", "ready_for_pickup", "canceled"].includes(order.status))) {
    const subject = event === "created" ? `Recebemos seu pedido #${order.number}` : `Pedido #${order.number}: ${STATUS_TEXT[order.status]}`;
    const body =
      event === "created"
        ? `Olá, ${firstName}!\nRecebemos seu pedido #${order.number} no valor de ${formatMoney(order.totalCents)}.\nVocê pode acompanhar cada etapa pelo link abaixo.`
        : `Olá, ${firstName}!\nSeu pedido #${order.number} está ${STATUS_TEXT[order.status]}.`;
    const ok = await sendEmail(order.customerEmail, subject, body, { url: trackingUrl, label: "Acompanhar pedido" });
    await record({ channel: "email", recipient: order.customerEmail.replace(/(.{2}).*(@.*)/, "$1***$2"), template: event, orderId, status: ok ? "sent" : "skipped" });
  }
}
