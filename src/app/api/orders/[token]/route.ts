import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { apiError, json } from "@/lib/api";
import { advanceDueOrders } from "@/lib/services/order-automation";

/** Status do pedido para atualização em tempo real (polling leve). Não expõe dados pessoais. */
export async function GET(_req: Request, ctx: RouteContext<"/api/orders/[token]">) {
  const { token } = await ctx.params;
  if (!token || token.length > 64) return apiError("Pedido não encontrado.", 404);
  const o = await db.query.orders.findFirst({ where: eq(schema.orders.publicToken, token), columns: { id: true, status: true, paymentStatus: true, updatedAt: true } });
  if (!o) return apiError("Pedido não encontrado.", 404);
  if (o.status !== "delivered" && o.status !== "canceled" && (await advanceDueOrders({ orderId: o.id }))) {
    const fresh = await db.query.orders.findFirst({ where: eq(schema.orders.id, o.id), columns: { status: true, paymentStatus: true, updatedAt: true } });
    if (fresh) Object.assign(o, fresh);
  }
  return json({ ok: true, status: o.status, paymentStatus: o.paymentStatus, updatedAt: o.updatedAt });
}
