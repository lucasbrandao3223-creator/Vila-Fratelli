"use server";
import { redirect } from "next/navigation";
import { logAccess } from "@/lib/services/audit";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { clientIp } from "@/lib/auth/request";
import { rateLimit } from "@/lib/auth/rate-limit";
import { normalizePhone } from "@/lib/utils";
import { getCurrentUser } from "@/lib/auth/session";
import type { FormState } from "../conta/actions";

/** Avaliação só pode ser feita pelo dono do link do pedido, após a entrega, uma vez por pedido. Publicação depende de moderação. */
export async function submitReviewAction(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = z
    .object({ token: z.string().min(10).max(64), rating: z.coerce.number().int().min(1, "Escolha uma nota.").max(5), comment: z.string().trim().max(600).optional(), showName: z.string().optional() })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const lim = await rateLimit(`review:${await clientIp()}`, 10, 3600);
  if (!lim.ok) return { error: "Muitas tentativas. Tente mais tarde." };
  const order = await db.query.orders.findFirst({ where: eq(schema.orders.publicToken, parsed.data.token) });
  if (!order || order.status !== "delivered") return { error: "Você poderá avaliar assim que o pedido for entregue." };
  const exists = await db.query.reviews.findFirst({ where: eq(schema.reviews.orderId, order.id) });
  if (exists) return { error: "Este pedido já foi avaliado. Obrigado!" };
  const parts = order.customerName.trim().split(/\s+/);
  const displayName = parsed.data.showName === "on" ? `${parts[0]}${parts.length > 1 ? ` ${parts[parts.length - 1]![0]}.` : ""}` : "Cliente";
  const user = await getCurrentUser();
  await db.insert(schema.reviews).values({ orderId: order.id, userId: order.userId ?? user?.id ?? null, displayName, rating: parsed.data.rating, comment: parsed.data.comment || null });
  await logAccess("review_created", user ? { id: user.id, name: user.name } : null, order.id);
  revalidatePath(`/pedido/${parsed.data.token}`);
  return { ok: true, message: "Obrigado pela avaliação! Ela será publicada após revisão." };
}

export async function trackOrderAction(_: FormState, fd: FormData): Promise<FormState> {
  const lim = await rateLimit(`track:${await clientIp()}`, 15, 15 * 60);
  if (!lim.ok) return { error: "Muitas tentativas. Aguarde alguns minutos." };
  const number = Number(String(fd.get("number") ?? "").replace(/\D/g, ""));
  const phone = normalizePhone(String(fd.get("phone") ?? ""));
  if (!number || !phone) return { error: "Informe o número do pedido e o telefone usado na compra." };
  const order = await db.query.orders.findFirst({ where: and(eq(schema.orders.number, number), eq(schema.orders.customerPhone, phone)) });
  if (!order) return { error: "Não encontramos um pedido com esses dados." };
  redirect(`/pedido/${order.publicToken}`);
}
