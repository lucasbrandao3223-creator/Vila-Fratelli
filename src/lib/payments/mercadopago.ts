import "server-only";
import { createHmac } from "node:crypto";
import { safeEqual } from "@/lib/auth/crypto";
import { SITE_URL } from "@/lib/env";

/**
 * Integração Mercado Pago (Checkout Pro). Só é ativada com MERCADOPAGO_ACCESS_TOKEN.
 * Fluxo: cria preferência -> cliente paga no ambiente do Mercado Pago -> webhook confirma o pagamento.
 */
const API = "https://api.mercadopago.com";

export function mercadoPagoConfigured() {
  return !!process.env.MERCADOPAGO_ACCESS_TOKEN;
}

export async function createPreference(order: { id: string; number: number; publicToken: string; totalCents: number; customerName: string; customerEmail: string | null }) {
  const res = await fetch(`${API}/checkout/preferences`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.MERCADOPAGO_ACCESS_TOKEN}`, "Content-Type": "application/json", "X-Idempotency-Key": `order-${order.id}` },
    body: JSON.stringify({
      items: [{ id: order.id, title: `Pedido #${order.number} — Vila Fratelli`, quantity: 1, currency_id: "BRL", unit_price: order.totalCents / 100 }],
      payer: { name: order.customerName, email: order.customerEmail ?? undefined },
      external_reference: order.id,
      notification_url: `${SITE_URL}/api/payments/mercadopago/webhook`,
      back_urls: { success: `${SITE_URL}/pedido/${order.publicToken}`, pending: `${SITE_URL}/pedido/${order.publicToken}`, failure: `${SITE_URL}/pedido/${order.publicToken}?pagamento=falhou` },
      auto_return: "approved",
      statement_descriptor: "VILAFRATELLI",
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Mercado Pago ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json()) as { id: string; init_point: string };
  return data;
}

export async function getPayment(paymentId: string) {
  const res = await fetch(`${API}/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: `Bearer ${process.env.MERCADOPAGO_ACCESS_TOKEN}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Mercado Pago ${res.status}`);
  return (await res.json()) as { id: number; status: string; external_reference: string | null; transaction_amount: number };
}

/** Valida a assinatura x-signature do webhook (manifesto "id:<data.id>;request-id:<x-request-id>;ts:<ts>;"). */
export function verifyWebhookSignature(headers: Headers, dataId: string) {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (!secret) return false;
  const sig = headers.get("x-signature") ?? "";
  const requestId = headers.get("x-request-id") ?? "";
  const parts = Object.fromEntries(sig.split(",").map((p) => p.trim().split("=") as [string, string]));
  if (!parts.ts || !parts.v1) return false;
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${parts.ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");
  return safeEqual(expected, parts.v1);
}
