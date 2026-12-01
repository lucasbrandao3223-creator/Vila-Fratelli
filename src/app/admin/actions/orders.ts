"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { updateOrderStatus } from "@/lib/services/orders";
import { audit } from "@/lib/services/audit";
import { advanceDueOrders } from "@/lib/services/order-automation";
import { uuid } from "@/lib/validation/schemas";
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
