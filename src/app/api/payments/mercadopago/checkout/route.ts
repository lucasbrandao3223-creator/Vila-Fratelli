import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { createPreference, mercadoPagoConfigured } from "@/lib/payments/mercadopago";
import { SITE_URL } from "@/lib/env";
import { logger } from "@/lib/logger";

/** Retomar o pagamento online de um pedido pendente (ex.: cliente fechou a aba do Mercado Pago). */
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("pedido") ?? "";
  const order = token.length <= 64 ? await db.query.orders.findFirst({ where: eq(schema.orders.publicToken, token) }) : null;
  if (!order || !mercadoPagoConfigured() || order.paymentMethod !== "online" || order.paymentStatus === "paid" || order.status === "canceled")
    return NextResponse.redirect(`${SITE_URL}/pedido/${encodeURIComponent(token)}`);
  try {
    const pref = await createPreference(order);
    return NextResponse.redirect(pref.init_point);
  } catch (error) {
    logger.error("mp_preference_failed", { error });
    return NextResponse.redirect(`${SITE_URL}/pedido/${order.publicToken}?pagamento=indisponivel`);
  }
}
