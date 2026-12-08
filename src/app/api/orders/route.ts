import { checkoutSchema, fieldErrors, firstError } from "@/lib/validation/schemas";
import { createOrder } from "@/lib/services/orders";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOrigin, clientIp } from "@/lib/auth/request";
import { rateLimit } from "@/lib/auth/rate-limit";
import { apiError, json, readJson } from "@/lib/api";
import { createPreference, mercadoPagoConfigured } from "@/lib/payments/mercadopago";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { logger } from "@/lib/logger";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return apiError("Origem não permitida.", 403);
  const ip = await clientIp();
  let body: unknown;
  try {
    body = await readJson(req);
  } catch {
    return apiError("Requisição inválida.");
  }
  // campo invisível preenchido = robô de spam: responde como erro genérico, sem criar pedido
  if (body && typeof body === "object" && (body as Record<string, unknown>).website) {
    logger.warn("order_honeypot", { ip });
    return apiError("Não foi possível finalizar. Tente novamente.", 400);
  }
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) return apiError(firstError(parsed.error), 422, { fields: fieldErrors(parsed.error) });

  const lim = await rateLimit(`order:${ip}`, 10, 10 * 60);
  if (!lim.ok) return apiError("Muitos pedidos em sequência. Aguarde alguns minutos ou fale conosco pelo WhatsApp.", 429);

  const user = await getCurrentUser();
  const result = await createOrder(parsed.data, user);
  if (!result.ok) return apiError(result.error, 422, result.field ? { fields: { [result.field]: result.error } } : undefined);

  let paymentUrl: string | null = null;
  if (result.paymentMethod === "online" && mercadoPagoConfigured()) {
    try {
      const order = await db.query.orders.findFirst({ where: eq(schema.orders.id, result.orderId) });
      const pref = await createPreference(order!);
      await db.update(schema.orders).set({ paymentReference: pref.id }).where(eq(schema.orders.id, result.orderId));
      paymentUrl = pref.init_point;
    } catch (error) {
      logger.error("mp_preference_failed", { error, orderId: result.orderId });
    }
  }
  return json({ ok: true, number: result.number, token: result.publicToken, duplicate: !!result.duplicate, paymentUrl });
}
