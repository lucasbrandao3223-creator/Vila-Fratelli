import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { apiError, json } from "@/lib/api";

/** Status do pedido para atualização em tempo real (polling leve). Não expõe dados pessoais. */
export async function GET(_req: Request, ctx: RouteContext<"/api/orders/[token]">) {
  const { token } = await ctx.params;
  if (!token || token.length > 64) return apiError("Pedido não encontrado.", 404);
  const o = await db.query.orders.findFirst({ where: eq(schema.orders.publicToken, token), columns: { id: true, status: true, paymentStatus: true, updatedAt: true } });
  if (!o) return apiError("Pedido não encontrado.", 404);
  return json({ ok: true, status: o.status, paymentStatus: o.paymentStatus, updatedAt: o.updatedAt });
}
