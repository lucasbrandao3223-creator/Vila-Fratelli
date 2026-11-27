"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { audit } from "@/lib/services/audit";
import { getSettings, saveSettings } from "@/lib/services/settings";
import { creditPoints } from "@/lib/services/loyalty";
import { saveImage, UploadError } from "@/lib/services/storage";
import { fieldErrors, uuid } from "@/lib/validation/schemas";
import { parseMoney } from "@/lib/utils";
import { zonedToUtc } from "@/lib/time";
import type { AdminState } from "@/components/admin/action-form";

const bool = (fd: FormData, k: string) => fd.get(k) === "on";
const optMoney = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const c = parseMoney(s);
  return c === null || c < 0 ? NaN : c;
};

async function parseDate(v: FormDataEntryValue | null, endOfDay = false) {
  const s = String(v ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  const tz = (await getSettings()).timezone;
  const start = zonedToUtc(y!, m!, d!, 0, 0, tz);
  return endOfDay ? new Date(start.getTime() + 86_400_000 - 1000) : start;
}

// ───────── Cupons ─────────

export async function saveCouponAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("marketing");
  const parsed = z
    .object({
      id: uuid.optional(),
      code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,30}$/, "Use 3 a 30 letras, números, - ou _."),
      description: z.string().trim().max(160).optional(),
      discountType: z.enum(["percent", "fixed", "free_delivery"]),
      value: z.string().trim().optional(),
      maxUses: z.string().trim().optional(),
      maxUsesPerCustomer: z.string().trim().optional(),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Verifique os campos.", fields: fieldErrors(parsed.error) };
  const d = parsed.data;
  let value = 0;
  if (d.discountType === "percent") {
    value = Math.round(Number(String(d.value).replace(",", ".")));
    if (!(value >= 1 && value <= 100)) return { error: "Percentual deve ser de 1 a 100.", fields: { value: "1 a 100." } };
  } else if (d.discountType === "fixed") {
    const c = parseMoney(d.value ?? "");
    if (!c || c <= 0) return { error: "Informe o valor do desconto.", fields: { value: "Valor inválido." } };
    value = c;
  }
  const minOrder = optMoney(fd.get("minOrder"));
  const maxDiscount = optMoney(fd.get("maxDiscount"));
  if (Number.isNaN(minOrder) || Number.isNaN(maxDiscount)) return { error: "Valores monetários inválidos." };
  const int = (s?: string) => (s ? Math.max(1, Math.floor(Number(s)) || 1) : null);
  const startsAt = await parseDate(fd.get("startsAt"));
  const endsAt = await parseDate(fd.get("endsAt"), true);
  if (startsAt && endsAt && endsAt < startsAt) return { error: "A data final é anterior à inicial.", fields: { endsAt: "Data inválida." } };
  const values = {
    code: d.code,
    description: d.description || null,
    discountType: d.discountType,
    value,
    minOrderCents: minOrder ?? 0,
    maxDiscountCents: maxDiscount,
    maxUses: int(d.maxUses),
    maxUsesPerCustomer: int(d.maxUsesPerCustomer),
    firstOrderOnly: bool(fd, "firstOrderOnly"),
    requiresLogin: bool(fd, "requiresLogin"),
    categoryIds: fd.getAll("categoryIds").map(String).filter((v) => uuid.safeParse(v).success),
    startsAt,
    endsAt,
    active: bool(fd, "active"),
  };
  const dup = await db.query.coupons.findFirst({ where: sql`upper(${schema.coupons.code}) = ${d.code}` });
  if (dup && dup.id !== d.id) return { error: "Já existe um cupom com esse código.", fields: { code: "Código em uso." } };
  if (d.id) await db.update(schema.coupons).set(values).where(eq(schema.coupons.id, d.id));
  else await db.insert(schema.coupons).values(values);
  await audit(user, d.id ? "coupon_update" : "coupon_create", "coupon", d.id, { code: d.code });
  revalidatePath("/admin/cupons");
  return { ok: true, message: "Cupom salvo." };
}

export async function deleteCouponAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("marketing");
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return { error: "Cupom inválido." };
  const used = await db.query.couponRedemptions.findFirst({ where: eq(schema.couponRedemptions.couponId, id.data) });
  if (used) {
    await db.update(schema.coupons).set({ active: false }).where(eq(schema.coupons.id, id.data));
    await audit(user, "coupon_disable", "coupon", id.data);
    revalidatePath("/admin/cupons");
    return { ok: true, message: "Cupom já foi usado em pedidos — foi desativado em vez de excluído." };
  }
  await db.delete(schema.coupons).where(eq(schema.coupons.id, id.data));
  await audit(user, "coupon_delete", "coupon", id.data);
  revalidatePath("/admin/cupons");
  return { ok: true, message: "Cupom excluído." };
}

// ───────── Promoções ─────────

export async function savePromotionAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("marketing");
  const parsed = z
    .object({
      id: uuid.optional(),
      name: z.string().trim().min(3, "Informe o nome.").max(80),
      description: z.string().trim().max(240).optional(),
      discountType: z.enum(["percent", "fixed"]),
      value: z.string().trim().min(1, "Informe o valor."),
      scope: z.enum(["all", "category", "product"]),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Verifique os campos.", fields: fieldErrors(parsed.error) };
  const d = parsed.data;
  const value = d.discountType === "percent" ? Math.round(Number(d.value.replace(",", "."))) : (parseMoney(d.value) ?? NaN);
  if (!Number.isFinite(value) || value <= 0 || (d.discountType === "percent" && value > 100)) return { error: "Valor de desconto inválido.", fields: { value: "Valor inválido." } };
  const categoryIds = fd.getAll("categoryIds").map(String).filter((v) => uuid.safeParse(v).success);
  const productIds = fd.getAll("productIds").map(String).filter((v) => uuid.safeParse(v).success);
  if (d.scope === "category" && !categoryIds.length) return { error: "Selecione ao menos uma categoria." };
  if (d.scope === "product" && !productIds.length) return { error: "Selecione ao menos um produto." };
  let imageUrl: string | undefined;
  const file = fd.get("image");
  if (file instanceof File && file.size > 0) {
    try {
      imageUrl = await saveImage(file, "promotions");
    } catch (e) {
      return { error: e instanceof UploadError ? e.message : "Falha no envio da imagem." };
    }
  }
  const startsAt = await parseDate(fd.get("startsAt"));
  const endsAt = await parseDate(fd.get("endsAt"), true);
  const values = {
    name: d.name,
    description: d.description || null,
    discountType: d.discountType,
    value,
    scope: d.scope,
    categoryIds: d.scope === "category" ? categoryIds : [],
    productIds: d.scope === "product" ? productIds : [],
    daysOfWeek: fd.getAll("days").map(Number).filter((n) => n >= 0 && n <= 6),
    startsAt,
    endsAt,
    showOnHome: bool(fd, "showOnHome"),
    active: bool(fd, "active"),
    ...(imageUrl ? { imageUrl } : {}),
  };
  if (d.id) await db.update(schema.promotions).set(values).where(eq(schema.promotions.id, d.id));
  else await db.insert(schema.promotions).values(values);
  await audit(user, d.id ? "promotion_update" : "promotion_create", "promotion", d.id, { name: d.name });
  revalidatePath("/", "layout");
  return { ok: true, message: "Promoção salva. Os preços do cardápio já foram atualizados." };
}

export async function deletePromotionAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("marketing");
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return { error: "Promoção inválida." };
  await db.delete(schema.promotions).where(eq(schema.promotions.id, id.data));
  await audit(user, "promotion_delete", "promotion", id.data);
  revalidatePath("/", "layout");
  return { ok: true, message: "Promoção excluída." };
}

// ───────── Fidelidade ─────────

export async function saveLoyaltyRulesAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("marketing");
  const pointsPerReal = Number(String(fd.get("pointsPerReal") ?? "").replace(",", "."));
  const expireDays = Math.floor(Number(fd.get("expireDays")));
  const welcomeBonus = Math.floor(Number(fd.get("welcomeBonus") || 0));
  const minOrder = optMoney(fd.get("minOrder"));
  if (!(pointsPerReal >= 0 && pointsPerReal <= 100)) return { error: "Pontos por real: de 0 a 100.", fields: { pointsPerReal: "Valor inválido." } };
  if (!(expireDays >= 0 && expireDays <= 3650)) return { error: "Validade: de 0 a 3650 dias.", fields: { expireDays: "Valor inválido." } };
  if (!(welcomeBonus >= 0 && welcomeBonus <= 100000) || Number.isNaN(minOrder)) return { error: "Valores inválidos." };
  await saveSettings({ loyalty: { enabled: bool(fd, "enabled"), pointsPerReal, expireDays, welcomeBonus, minOrderCents: minOrder ?? 0 } });
  await audit(user, "loyalty_rules", "settings", null, { pointsPerReal, expireDays, welcomeBonus });
  revalidatePath("/", "layout");
  return { ok: true, message: "Regras do programa atualizadas." };
}

export async function saveRewardAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("marketing");
  const parsed = z
    .object({
      id: uuid.optional(),
      name: z.string().trim().min(3, "Informe o nome.").max(80),
      description: z.string().trim().max(200).optional(),
      pointsCost: z.coerce.number().int().min(1, "Mínimo 1 ponto.").max(1_000_000),
      rewardType: z.enum(["discount_fixed", "free_delivery"]),
      value: z.string().optional(),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Verifique os campos.", fields: fieldErrors(parsed.error) };
  const d = parsed.data;
  const valueCents = d.rewardType === "discount_fixed" ? (parseMoney(d.value ?? "") ?? 0) : 0;
  if (d.rewardType === "discount_fixed" && valueCents <= 0) return { error: "Informe o valor do desconto.", fields: { value: "Valor inválido." } };
  const values = { name: d.name, description: d.description || null, pointsCost: d.pointsCost, rewardType: d.rewardType, valueCents, active: bool(fd, "active") };
  if (d.id) await db.update(schema.loyaltyRewards).set(values).where(eq(schema.loyaltyRewards.id, d.id));
  else await db.insert(schema.loyaltyRewards).values(values);
  await audit(user, d.id ? "reward_update" : "reward_create", "reward", d.id, { name: d.name });
  revalidatePath("/admin/fidelidade");
  return { ok: true, message: "Recompensa salva." };
}

export async function deleteRewardAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("marketing");
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return { error: "Recompensa inválida." };
  await db.delete(schema.loyaltyRewards).where(eq(schema.loyaltyRewards.id, id.data));
  await audit(user, "reward_delete", "reward", id.data);
  revalidatePath("/admin/fidelidade");
  return { ok: true, message: "Recompensa excluída." };
}

/** Ajuste manual de pontos (crédito) para um cliente. */
export async function adjustPointsAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("customers");
  const id = uuid.safeParse(fd.get("userId"));
  const points = Math.floor(Number(fd.get("points")));
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 120);
  if (!id.success || !(points > 0 && points <= 100000)) return { error: "Informe uma quantidade de pontos válida (crédito)." };
  if (!reason) return { error: "Informe o motivo.", fields: { reason: "Obrigatório." } };
  await creditPoints(id.data, points, `Ajuste: ${reason}`, { type: "adjust" });
  await audit(user, "points_adjust", "user", id.data, { points, reason });
  revalidatePath(`/admin/clientes/${id.data}`);
  return { ok: true, message: `${points} pontos creditados.` };
}
