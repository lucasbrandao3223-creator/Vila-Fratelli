"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { reverseOrderPoints } from "@/lib/services/loyalty";
import { db, schema } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { updateOrderStatus } from "@/lib/services/orders";
import { audit } from "@/lib/services/audit";
import { advanceDueOrders } from "@/lib/services/order-automation";
import { uuid } from "@/lib/validation/schemas";
import { parseMoney } from "@/lib/utils";
import type { AdminState } from "@/components/admin/action-form";

const STATUSES = ["received", "confirmed", "preparing", "out_for_delivery", "ready_for_pickup", "delivered", "canceled"] as const;

export async function updateStatusAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("orders");
  const parsed = z.object({ id: uuid, status: z.enum(STATUSES), note: z.string().trim().max(300).optional() }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Dados inválidos." };
  if (parsed.data.status === "canceled" && !parsed.data.note) return { error: "Informe o motivo do cancelamento.", fields: { note: "Obrigatório para cancelar." } };
  try {
    const o = await updateOrderStatus(parsed.data.id, parsed.data.status, user.id, parsed.data.note);
    if (!o) return { error: "Não foi possível atualizar." };
    await audit(user, "order_status", "order", o.id, { number: o.number, status: parsed.data.status });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Não foi possível atualizar." };
  }
  revalidatePath("/admin/pedidos");
  revalidatePath(`/admin/pedidos/${parsed.data.id}`);
  return { ok: true, message: "Status atualizado." };
}

export async function updatePaymentAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("orders");
  const parsed = z.object({ id: uuid, paymentStatus: z.enum(["pending", "paid", "failed", "refunded"]) }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Dados inválidos." };
  const [o] = await db.update(schema.orders).set({ paymentStatus: parsed.data.paymentStatus, updatedAt: new Date() }).where(eq(schema.orders.id, parsed.data.id)).returning();
  if (!o) return { error: "Pedido não encontrado." };
  await audit(user, "order_payment", "order", o.id, { number: o.number, paymentStatus: parsed.data.paymentStatus });
  if (o.paymentStatus === "paid") await advanceDueOrders({ orderId: o.id });
  revalidatePath(`/admin/pedidos/${o.id}`);
  revalidatePath("/admin/pedidos");
  return { ok: true, message: "Pagamento atualizado." };
}

/**
 * Edita um pedido em andamento: quantidade/remoção de itens, taxa de entrega e desconto extra.
 * O motivo é obrigatório e fica no registro de atividades. O cliente vê os valores novos no acompanhamento.
 */
export async function editOrderAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("orders");
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return { error: "Pedido inválido." };
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 200);
  if (reason.length < 3) return { error: "Escreva o motivo da alteração.", fields: { reason: "Obrigatório." } };
  const money = (k: string) => {
    const v = String(fd.get(k) ?? "").trim();
    if (!v) return 0;
    const n = parseMoney(v);
    return n === null || n < 0 ? null : n;
  };
  const fee = money("deliveryFee");
  const extra = money("extraDiscount");
  if (fee === null) return { error: "Taxa de entrega inválida.", fields: { deliveryFee: "Valor inválido." } };
  if (extra === null) return { error: "Desconto inválido.", fields: { extraDiscount: "Valor inválido." } };

  const order = await db.query.orders.findFirst({ where: eq(schema.orders.id, id.data) });
  if (!order) return { error: "Pedido não encontrado." };
  if (order.status === "delivered" || order.status === "canceled") return { error: "Pedido finalizado não pode ser editado." };
  const items = await db.select().from(schema.orderItems).where(eq(schema.orderItems.orderId, order.id));
  const qty = new Map(items.map((it) => [it.id, Math.max(0, Math.min(99, Math.round(Number(fd.get(`qty_${it.id}`) ?? it.quantity)) || 0))]));
  const kept = items.filter((it) => (qty.get(it.id) ?? 0) > 0);
  if (!kept.length) return { error: "O pedido precisa ter pelo menos um item. Para desistir de tudo, use “Cancelar pedido”." };

  const subtotal = kept.reduce((n, it) => n + it.unitPriceCents * qty.get(it.id)!, 0);
  const deliveryFee = order.fulfillment === "delivery" ? fee : 0;
  const discount = Math.min(subtotal + deliveryFee, Math.max(0, order.discountCents) + extra);
  const total = subtotal + deliveryFee - discount;
  const changes = items
    .filter((it) => qty.get(it.id) !== it.quantity)
    .map((it) => (qty.get(it.id) ? `${it.name}: ${it.quantity} → ${qty.get(it.id)}` : `${it.name}: removido`));
  if (deliveryFee !== order.deliveryFeeCents) changes.push(`taxa de entrega ${order.deliveryFeeCents / 100} → ${deliveryFee / 100}`);
  if (extra) changes.push(`desconto extra ${extra / 100}`);
  if (!changes.length) return { error: "Nada foi alterado." };

  await db.transaction(async (tx) => {
    for (const it of items) {
      const q = qty.get(it.id)!;
      if (q === 0) await tx.delete(schema.orderItems).where(eq(schema.orderItems.id, it.id));
      else if (q !== it.quantity) await tx.update(schema.orderItems).set({ quantity: q, totalCents: it.unitPriceCents * q }).where(eq(schema.orderItems.id, it.id));
    }
    await tx.update(schema.orders).set({ subtotalCents: subtotal, deliveryFeeCents: deliveryFee, discountCents: discount, totalCents: total, updatedAt: new Date() }).where(eq(schema.orders.id, order.id));
  });
  await audit(user, "order_edit", "order", order.id, { number: order.number, reason, changes, totalBefore: order.totalCents, totalAfter: total });
  revalidatePath(`/admin/pedidos/${order.id}`);
  revalidatePath("/admin/pedidos");
  return { ok: true, message: `Pedido alterado. Novo total: R$ ${(total / 100).toFixed(2).replace(".", ",")}.` };
}

/**
 * Exclui um pedido de vez (ex.: pedidos feitos para testar o site). Só administrador.
 * Devolve pontos/cupom como num cancelamento e apaga itens, histórico e avaliação do pedido.
 */
export async function deleteOrderAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("team");
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return { error: "Pedido inválido." };
  if (String(fd.get("confirm") ?? "").trim().toUpperCase() !== "EXCLUIR") return { error: "Digite EXCLUIR para confirmar.", fields: { confirm: "Digite EXCLUIR." } };
  const order = await db.query.orders.findFirst({ where: eq(schema.orders.id, id.data) });
  if (!order) return { error: "Pedido não encontrado." };
  if (order.status !== "canceled") {
    await reverseOrderPoints(order.id);
    if (order.couponCode) await db.update(schema.coupons).set({ usedCount: sql`greatest(${schema.coupons.usedCount} - 1, 0)` }).where(sql`upper(${schema.coupons.code}) = upper(${order.couponCode})`);
  }
  await db.delete(schema.orders).where(eq(schema.orders.id, order.id));
  await audit(user, "order_delete", "order", order.id, { number: order.number, customer: order.customerName, total: order.totalCents });
  revalidatePath("/admin/pedidos");
  revalidatePath("/admin");
  redirect("/admin/pedidos?status=todos&excluido=" + order.number);
}
