import "server-only";
import { FEE_TO_CONFIRM_NOTE } from "@/lib/delivery-fee";
import { and, asc, eq, ne, or, sql } from "drizzle-orm";
import { db, schema, type Tx } from "@/lib/db";
import { priceLine, evaluateCoupon, computeTotal, type PricedLine } from "@/lib/pricing/engine";
import { alcoholicProductIds, getCatalog } from "./catalog";
import { getSettings, onlinePaymentAvailable } from "./settings";
import { getActiveNeighborhoods, getStoreStatus } from "./store";
import { getBalance, redeemPoints, LoyaltyError, reverseOrderPoints, awardOrderPoints } from "./loyalty";
import { notifyOrderEvent } from "./notifications";
import { advanceDueOrders } from "./order-automation";
import { logAccess } from "./audit";
import { notifyStaff } from "./push";
import { after } from "next/server";
import { randomToken } from "@/lib/auth/crypto";
import type { SessionUser } from "@/lib/auth/session";
import type { CheckoutInput, QuoteInput } from "@/lib/validation/schemas";
import { formatMoney } from "@/lib/utils";
import { logger } from "@/lib/logger";
import { isValidSlot } from "@/lib/hours";

type Executor = typeof db | Tx;

export type QuoteResult = {
  lines: PricedLine[];
  subtotalCents: number;
  deliveryFeeCents: number;
  couponDiscountCents: number;
  rewardDiscountCents: number;
  discountCents: number;
  totalCents: number;
  minOrderCents: number;
  coupon: { code: string; description: string | null; ok: boolean; error?: string; freeDelivery?: boolean } | null;
  reward: { id: string; name: string; pointsCost: number; ok: boolean; error?: string } | null;
  /** id é null quando não há bairros cadastrados e o cliente digitou o bairro */
  neighborhood: { id: string | null; name: string; feeCents: number; etaMinMinutes: number | null; etaMaxMinutes: number | null } | null;
  /** taxa de entrega ainda a combinar com a pizzaria (entrega sem bairros cadastrados e sem taxa padrão) */
  feeToConfirm: boolean;
  loyaltyBalance: number | null;
  errors: string[];
};

async function findCoupon(code: string, ex: Executor, lock = false) {
  const q = ex.select().from(schema.coupons).where(sql`upper(${schema.coupons.code}) = upper(${code.trim()})`).limit(1);
  const rows = lock ? await q.for("update") : await q;
  return rows[0] ?? null;
}

/** Regras de uso do cupom que dependem do histórico (limite total, por cliente e primeira compra). */
async function checkCouponUsage(coupon: typeof schema.coupons.$inferSelect, who: { userId?: string | null; phone?: string | null }, ex: Executor): Promise<string | null> {
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) return "Este cupom atingiu o limite de utilizações.";
  if (coupon.requiresLogin && !who.userId) return "Entre na sua conta para usar este cupom.";
  const conds = [];
  if (who.userId) conds.push(eq(schema.couponRedemptions.userId, who.userId));
  if (who.phone) conds.push(eq(schema.couponRedemptions.phone, who.phone));
  if (coupon.maxUsesPerCustomer && conds.length) {
    const [r] = await ex
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.couponRedemptions)
      .innerJoin(schema.orders, eq(schema.orders.id, schema.couponRedemptions.orderId))
      .where(and(eq(schema.couponRedemptions.couponId, coupon.id), ne(schema.orders.status, "canceled"), or(...conds)));
    if (Number(r?.n ?? 0) >= coupon.maxUsesPerCustomer) return "Você já utilizou este cupom.";
  }
  if (coupon.firstOrderOnly) {
    const oc = [];
    if (who.userId) oc.push(eq(schema.orders.userId, who.userId));
    if (who.phone) oc.push(eq(schema.orders.customerPhone, who.phone));
    if (!oc.length) return null; // validado novamente no checkout com o telefone
    const [r] = await ex.select({ n: sql<number>`count(*)::int` }).from(schema.orders).where(and(ne(schema.orders.status, "canceled"), or(...oc)));
    if (Number(r?.n ?? 0) > 0) return "Cupom válido apenas para a primeira compra.";
  }
  return null;
}

export async function quoteOrder(input: QuoteInput, user: SessionUser | null, opts: { phone?: string | null; ex?: Executor; lockCoupon?: boolean } = {}): Promise<QuoteResult> {
  const ex = opts.ex ?? db;
  const [catalog, settings, neighborhoods] = await Promise.all([getCatalog(), getSettings(), getActiveNeighborhoods()]);
  const now = new Date();
  const errors: string[] = [];

  const lines = input.items.map((cfg) => priceLine(cfg, catalog.pricing, now));
  const okLines = lines.filter((l): l is Extract<PricedLine, { ok: true }> => l.ok);
  if (lines.length !== okLines.length) errors.push("Alguns itens do carrinho precisam de atenção.");
  const subtotalCents = okLines.reduce((a, l) => a + l.totalCents, 0);

  let deliveryFeeCents = 0;
  let minOrderCents = settings.ordering.minOrderCents;
  let neighborhood: QuoteResult["neighborhood"] = null;
  let feeToConfirm = false;
  if (input.fulfillment === "delivery") {
    if (!settings.ordering.deliveryEnabled) errors.push("Entrega indisponível no momento.");
    if (neighborhoods.length === 0) {
      // ainda sem bairros cadastrados: aceita o bairro digitado, com a taxa padrão ou a combinar
      const name = input.neighborhoodName?.trim().replace(/\s+/g, " ");
      const fee = settings.ordering.openDeliveryFeeCents;
      feeToConfirm = fee == null;
      if (name && name.length >= 2) {
        neighborhood = { id: null, name, feeCents: fee ?? 0, etaMinMinutes: null, etaMaxMinutes: null };
        deliveryFeeCents = fee ?? 0;
      }
    } else if (input.neighborhoodId) {
      const n = neighborhoods.find((x) => x.id === input.neighborhoodId);
      if (!n) errors.push("Não entregamos neste bairro no momento.");
      else {
        neighborhood = { id: n.id, name: n.name, feeCents: n.feeCents, etaMinMinutes: n.etaMinMinutes, etaMaxMinutes: n.etaMaxMinutes };
        deliveryFeeCents = n.feeCents;
        minOrderCents = Math.max(minOrderCents, n.minOrderCents);
      }
    }
  } else if (input.fulfillment === "pickup" && !settings.ordering.pickupEnabled) {
    errors.push("Retirada no local indisponível no momento.");
  }

  // Cupom
  let coupon: QuoteResult["coupon"] = null;
  let couponDiscountCents = 0;
  let freeDelivery = false;
  if (input.couponCode?.trim()) {
    const c = await findCoupon(input.couponCode, ex, opts.lockCoupon);
    if (!c) coupon = { code: input.couponCode.trim().toUpperCase(), description: null, ok: false, error: "Cupom não encontrado." };
    else {
      const usageError = await checkCouponUsage(c, { userId: user?.id, phone: opts.phone ?? user?.phone }, ex);
      const ev = usageError
        ? ({ ok: false, error: usageError } as const)
        : evaluateCoupon(c, { lines: okLines.map((l) => ({ categoryId: l.categoryId, totalCents: l.totalCents })), deliveryFeeCents, now });
      if (ev.ok) {
        couponDiscountCents = ev.discountCents;
        freeDelivery = ev.freeDelivery;
        coupon = { code: c.code.toUpperCase(), description: c.description, ok: true, freeDelivery };
      } else coupon = { code: c.code.toUpperCase(), description: c.description, ok: false, error: ev.error };
    }
  }

  // Recompensa de fidelidade
  let reward: QuoteResult["reward"] = null;
  let rewardDiscountCents = 0;
  let loyaltyBalance: number | null = null;
  if (user && settings.loyalty.enabled) loyaltyBalance = await getBalance(user.id, ex);
  if (input.rewardId) {
    const r = await ex.query.loyaltyRewards.findFirst({ where: and(eq(schema.loyaltyRewards.id, input.rewardId), eq(schema.loyaltyRewards.active, true)) });
    if (!r || !settings.loyalty.enabled) reward = { id: input.rewardId, name: "Recompensa", pointsCost: 0, ok: false, error: "Recompensa indisponível." };
    else if (!user) reward = { id: r.id, name: r.name, pointsCost: r.pointsCost, ok: false, error: "Entre na sua conta para usar seus pontos." };
    else if ((loyaltyBalance ?? 0) < r.pointsCost) reward = { id: r.id, name: r.name, pointsCost: r.pointsCost, ok: false, error: "Saldo de pontos insuficiente." };
    else if (r.rewardType === "free_delivery" && (deliveryFeeCents <= 0 || freeDelivery))
      reward = { id: r.id, name: r.name, pointsCost: r.pointsCost, ok: false, error: "Seu pedido não tem taxa de entrega para descontar." };
    else {
      reward = { id: r.id, name: r.name, pointsCost: r.pointsCost, ok: true };
      rewardDiscountCents = r.rewardType === "free_delivery" ? deliveryFeeCents : Math.min(r.valueCents, Math.max(0, subtotalCents - couponDiscountCents));
    }
  }

  const { discountCents, totalCents } = computeTotal({ subtotalCents, deliveryFeeCents, discountCents: couponDiscountCents + rewardDiscountCents });
  if (okLines.length > 0 && subtotalCents < minOrderCents) errors.push(`O pedido mínimo é de ${formatMoney(minOrderCents)}.`);

  return { lines, subtotalCents, deliveryFeeCents, couponDiscountCents, rewardDiscountCents, discountCents, totalCents, minOrderCents, coupon, reward, neighborhood, feeToConfirm, loyaltyBalance, errors };
}

export type CreateOrderResult =
  | { ok: true; orderId: string; number: number; publicToken: string; paymentMethod: string; duplicate?: boolean }
  | { ok: false; error: string; field?: string };

class CheckoutError extends Error {
  constructor(message: string, public field?: string) {
    super(message);
  }
}

export async function createOrder(input: CheckoutInput, user: SessionUser | null): Promise<CreateOrderResult> {
  // Idempotência: o mesmo envio (clique duplo, nova tentativa de rede) devolve o mesmo pedido.
  const existing = await db.query.orders.findFirst({ where: eq(schema.orders.idempotencyKey, input.idempotencyKey) });
  if (existing) return { ok: true, orderId: existing.id, number: existing.number, publicToken: existing.publicToken, paymentMethod: existing.paymentMethod, duplicate: true };

  const [settings, status] = await Promise.all([getSettings(), getStoreStatus()]);

  // Horário / agendamento
  let scheduledFor: Date | null = null;
  if (input.scheduledFor) {
    scheduledFor = new Date(input.scheduledFor);
    if (!status.canSchedule || !isValidSlot(scheduledFor, status.slots.map((s) => new Date(s))))
      return { ok: false, error: "O horário escolhido não está mais disponível. Escolha outro.", field: "scheduledFor" };
  } else if (!status.open) {
    return { ok: false, error: status.canSchedule ? `${status.reason} Você pode agendar seu pedido.` : (status.reason ?? "Loja fechada."), field: "scheduledFor" };
  }

  // Forma de pagamento
  const p = settings.payments;
  const methodOk =
    (input.paymentMethod === "pix" && p.pixEnabled && !!p.pixKey) ||
    (input.paymentMethod === "pix_on_delivery" && p.pixOnDeliveryEnabled) ||
    (input.paymentMethod === "cash" && p.cashEnabled) ||
    (input.paymentMethod === "card_on_delivery" && p.cardOnDeliveryEnabled) ||
    (input.paymentMethod === "online" && onlinePaymentAvailable(settings));
  if (!methodOk) return { ok: false, error: "Forma de pagamento indisponível.", field: "paymentMethod" };

  // Bebida alcoólica: venda proibida a menores de 18 anos (ECA, art. 243)
  if (!input.ageConfirmed) {
    const alcohol = new Set(await alcoholicProductIds());
    if (input.items.some((i) => alcohol.has(i.productId)))
      return { ok: false, error: "Seu pedido tem bebida alcoólica: confirme que você tem 18 anos ou mais.", field: "ageConfirmed" };
  }

  try {
    const created = await db.transaction(async (tx) => {
      const quote = await quoteOrder(
        { items: input.items, fulfillment: input.fulfillment, neighborhoodId: input.address?.neighborhoodId ?? null, neighborhoodName: input.address?.neighborhoodName ?? null, couponCode: input.couponCode, rewardId: input.rewardId },
        user,
        { phone: input.customer.phone, ex: tx, lockCoupon: true },
      );
      const bad = quote.lines.find((l) => !l.ok);
      if (bad && !bad.ok) throw new CheckoutError(`Item do carrinho: ${bad.error}`);
      if (input.fulfillment === "delivery" && !quote.neighborhood) throw new CheckoutError(input.address?.neighborhoodId ? "Não entregamos neste bairro no momento." : "Informe o seu bairro.", "address.neighborhoodId");
      if (quote.errors.length) throw new CheckoutError(quote.errors[0]!);
      if (quote.coupon && !quote.coupon.ok) throw new CheckoutError(quote.coupon.error ?? "Cupom inválido.", "couponCode");
      if (quote.reward && !quote.reward.ok) throw new CheckoutError(quote.reward.error ?? "Recompensa inválida.", "rewardId");

      let changeForCents: number | null = null;
      if (input.paymentMethod === "cash" && input.changeForCents) {
        if (input.changeForCents < quote.totalCents) throw new CheckoutError(`O valor para troco deve ser maior ou igual ao total (${formatMoney(quote.totalCents)}).`, "changeForCents");
        changeForCents = input.changeForCents;
      }

      const lines = quote.lines.filter((l): l is Extract<PricedLine, { ok: true }> => l.ok);
      const a = input.fulfillment === "delivery" ? input.address! : null;
      const [order] = await tx
        .insert(schema.orders)
        .values({
          publicToken: randomToken(24),
          idempotencyKey: input.idempotencyKey,
          userId: user?.id ?? null,
          customerName: input.customer.name,
          customerPhone: input.customer.phone,
          customerEmail: input.customer.email ?? user?.email ?? null,
          fulfillment: input.fulfillment,
          cep: a?.cep ?? null,
          street: a?.street ?? null,
          addressNumber: a?.number ?? null,
          complement: a?.complement ?? null,
          neighborhoodId: quote.neighborhood?.id ?? null,
          neighborhoodName: quote.neighborhood?.name ?? null,
          city: settings.address.city || null,
          reference: a?.reference ?? null,
          scheduledFor,
          paymentMethod: input.paymentMethod,
          changeForCents,
          subtotalCents: quote.subtotalCents,
          discountCents: quote.discountCents,
          deliveryFeeCents: quote.deliveryFeeCents,
          totalCents: quote.totalCents,
          couponCode: quote.coupon?.ok ? quote.coupon.code : null,
          loyaltyRewardName: quote.reward?.ok ? quote.reward.name : null,
          loyaltyPointsSpent: quote.reward?.ok ? quote.reward.pointsCost : 0,
          notes: (input.fulfillment === "delivery" && quote.feeToConfirm ? `${FEE_TO_CONFIRM_NOTE} ${input.notes ?? ""}`.trim() : input.notes) || null,
        })
        .returning();
      if (!order) throw new Error("Falha ao gravar pedido.");

      await tx.insert(schema.orderItems).values(
        lines.map((l) => ({
          orderId: order.id,
          productId: l.productId,
          name: l.name,
          quantity: l.quantity,
          unitPriceCents: l.unitPriceCents,
          totalCents: l.totalCents,
          details: l.details,
          config: l.config as Record<string, unknown>,
          notes: l.config.notes ?? null,
        })),
      );
      await tx.insert(schema.orderStatusHistory).values({ orderId: order.id, status: "received", note: scheduledFor ? "Pedido agendado" : null });

      if (quote.coupon?.ok) {
        const c = await findCoupon(quote.coupon.code, tx, true);
        if (!c) throw new CheckoutError("Cupom inválido.", "couponCode");
        const upd = await tx
          .update(schema.coupons)
          .set({ usedCount: sql`${schema.coupons.usedCount} + 1` })
          .where(and(eq(schema.coupons.id, c.id), or(sql`${schema.coupons.maxUses} IS NULL`, sql`${schema.coupons.usedCount} < ${schema.coupons.maxUses}`)))
          .returning({ id: schema.coupons.id });
        if (!upd.length) throw new CheckoutError("Este cupom atingiu o limite de utilizações.", "couponCode");
        await tx.insert(schema.couponRedemptions).values({ couponId: c.id, orderId: order.id, userId: user?.id ?? null, phone: input.customer.phone });
      }
      if (quote.reward?.ok && user) await redeemPoints(tx, user.id, quote.reward.pointsCost, order.id, `Resgate: ${quote.reward.name} (pedido #${order.number})`);

      if (user && input.saveAddress && a && quote.neighborhood?.id) {
        const dup = await tx.query.addresses.findFirst({
          where: and(eq(schema.addresses.userId, user.id), eq(schema.addresses.street, a.street), eq(schema.addresses.number, a.number)),
        });
        if (!dup) {
          const [{ n }] = (await tx.select({ n: sql<number>`count(*)::int` }).from(schema.addresses).where(eq(schema.addresses.userId, user.id))) as [{ n: number }];
          await tx.insert(schema.addresses).values({
            userId: user.id,
            label: "Endereço",
            cep: a.cep ?? null,
            street: a.street,
            number: a.number,
            complement: a.complement ?? null,
            neighborhoodId: quote.neighborhood.id,
            neighborhoodName: quote.neighborhood.name,
            reference: a.reference ?? null,
            isDefault: Number(n) === 0,
          });
        }
      }
      if (user && !user.phone) await tx.update(schema.users).set({ phone: input.customer.phone }).where(eq(schema.users.id, user.id));
      return order;
    });

    notifyOrderEvent(created.id, "created").catch((error) => logger.error("notify_failed", { error, orderId: created.id }));
    await logAccess("order_created", user ? { id: user.id, name: user.name } : null, created.id);
    // avisa a equipe no celular (depois de responder ao cliente, sem atrasar o pedido)
    after(() =>
      notifyStaff({
        title: `🍕 Novo pedido #${created.number}`,
        body: `${created.customerName.split(" ")[0]} · ${created.fulfillment === "delivery" ? `Entrega${created.neighborhoodName ? ` (${created.neighborhoodName})` : ""}` : "Retirada"} · ${formatMoney(created.totalCents)}`,
        url: `/admin/pedidos/${created.id}`,
        tag: `pedido-${created.number}`,
      }),
    );
    await advanceDueOrders({ orderId: created.id }); // confirmação automática imediata, se configurada
    logger.info("order_created", { number: created.number, total: created.totalCents });
    return { ok: true, orderId: created.id, number: created.number, publicToken: created.publicToken, paymentMethod: created.paymentMethod };
  } catch (e) {
    if (e instanceof CheckoutError) return { ok: false, error: e.message, field: e.field };
    if (e instanceof LoyaltyError) return { ok: false, error: e.message, field: "rewardId" };
    // corrida entre dois envios simultâneos com a mesma chave
    if (e && typeof e === "object" && "code" in e && (e as { code?: string }).code === "23505") {
      const again = await db.query.orders.findFirst({ where: eq(schema.orders.idempotencyKey, input.idempotencyKey) });
      if (again) return { ok: true, orderId: again.id, number: again.number, publicToken: again.publicToken, paymentMethod: again.paymentMethod, duplicate: true };
    }
    logger.error("order_create_failed", { error: e });
    return { ok: false, error: "Não foi possível registrar o pedido agora. Tente novamente em instantes." };
  }
}

// ───────── Consulta e status ─────────

export const STATUS_LABELS: Record<schema.OrderStatus, string> = {
  received: "Pedido recebido",
  confirmed: "Pedido confirmado",
  preparing: "Em preparação",
  out_for_delivery: "Saiu para entrega",
  ready_for_pickup: "Pronto para retirada",
  delivered: "Entregue",
  canceled: "Cancelado",
};

export const PAYMENT_LABELS: Record<schema.PaymentMethod, string> = {
  pix: "Pix",
  pix_on_delivery: "Pix na entrega",
  cash: "Dinheiro",
  card_on_delivery: "Cartão na entrega",
  online: "Pagamento online",
};

export const PAYMENT_STATUS_LABELS: Record<schema.PaymentStatus, string> = {
  pending: "Aguardando",
  paid: "Pago",
  failed: "Falhou",
  refunded: "Estornado",
};

export function statusFlow(fulfillment: "delivery" | "pickup"): schema.OrderStatus[] {
  return fulfillment === "delivery"
    ? ["received", "confirmed", "preparing", "out_for_delivery", "delivered"]
    : ["received", "confirmed", "preparing", "ready_for_pickup", "delivered"];
}

export async function getOrderByToken(token: string) {
  if (!token || token.length > 64) return null;
  let order = await db.query.orders.findFirst({ where: eq(schema.orders.publicToken, token) });
  if (!order) return null;
  if (order.status !== "delivered" && order.status !== "canceled" && (await advanceDueOrders({ orderId: order.id })))
    order = (await db.query.orders.findFirst({ where: eq(schema.orders.id, order.id) })) ?? order;
  const [items, history, review] = await Promise.all([
    db.select().from(schema.orderItems).where(eq(schema.orderItems.orderId, order.id)),
    db.select().from(schema.orderStatusHistory).where(eq(schema.orderStatusHistory.orderId, order.id)).orderBy(asc(schema.orderStatusHistory.createdAt)),
    db.query.reviews.findFirst({ where: eq(schema.reviews.orderId, order.id) }),
  ]);
  return { order, items, history, review: review ?? null };
}

export async function updateOrderStatus(
  orderId: string,
  status: schema.OrderStatus,
  byUserId: string | null,
  note?: string,
  opts: { expect?: schema.OrderStatus; at?: Date } = {},
) {
  const order = await db.query.orders.findFirst({ where: eq(schema.orders.id, orderId) });
  if (!order) throw new Error("Pedido não encontrado.");
  if (order.status === status) return order;
  if (opts.expect && order.status !== opts.expect) return null; // outra pessoa/processo já mudou o status
  if (order.status === "canceled") throw new Error("Pedido cancelado não pode mudar de status.");
  if (status === "out_for_delivery" && order.fulfillment !== "delivery") throw new Error("Pedido de retirada não sai para entrega.");
  if (status === "ready_for_pickup" && order.fulfillment !== "pickup") throw new Error("Pedido de entrega não fica pronto para retirada.");

  // Atualiza só se o status ainda for o que lemos: evita duas mudanças simultâneas (painel + automação)
  const updated = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(schema.orders)
      .set({ status, updatedAt: new Date(), cancelReason: status === "canceled" ? note || null : order.cancelReason })
      .where(and(eq(schema.orders.id, orderId), eq(schema.orders.status, order.status)))
      .returning();
    if (!row) return null;
    await tx.insert(schema.orderStatusHistory).values({ orderId, status, note: note || null, byUserId, ...(opts.at ? { createdAt: opts.at } : {}) });
    return row;
  });
  if (!updated) {
    if (opts.expect) return null;
    throw new Error("O pedido foi atualizado por outra pessoa. Recarregue a página.");
  }

  if (status === "delivered") await awardOrderPoints(orderId);
  if (status === "canceled") {
    await reverseOrderPoints(orderId);
    if (order.couponCode)
      await db.update(schema.coupons).set({ usedCount: sql`greatest(${schema.coupons.usedCount} - 1, 0)` }).where(sql`upper(${schema.coupons.code}) = upper(${order.couponCode})`);
  }
  notifyOrderEvent(orderId, "status").catch((error) => logger.error("notify_failed", { error, orderId }));
  return updated;
}
