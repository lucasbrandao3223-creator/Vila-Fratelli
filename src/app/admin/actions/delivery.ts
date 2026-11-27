"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { audit } from "@/lib/services/audit";
import { saveSettings, getSettings } from "@/lib/services/settings";
import { fieldErrors, uuid } from "@/lib/validation/schemas";
import { parseMoney } from "@/lib/utils";
import type { AdminState } from "@/components/admin/action-form";

const bool = (fd: FormData, k: string) => fd.get(k) === "on";

export async function saveNeighborhoodAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("delivery");
  const parsed = z
    .object({
      id: uuid.optional(),
      name: z.string().trim().min(2, "Informe o bairro.").max(80),
      fee: z.string().trim(),
      minOrder: z.string().trim().optional(),
      etaMin: z.string().optional(),
      etaMax: z.string().optional(),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Verifique os campos.", fields: fieldErrors(parsed.error) };
  const d = parsed.data;
  const fee = parseMoney(d.fee || "0");
  const min = parseMoney(d.minOrder || "0");
  if (fee === null || fee < 0) return { error: "Taxa inválida.", fields: { fee: "Valor inválido." } };
  if (min === null || min < 0) return { error: "Pedido mínimo inválido.", fields: { minOrder: "Valor inválido." } };
  const eta = (v?: string) => (v ? Math.max(1, Math.min(600, Math.round(Number(v)) || 0)) || null : null);
  const etaMin = eta(d.etaMin);
  const etaMax = eta(d.etaMax);
  if (etaMin && etaMax && etaMax < etaMin) return { error: "Prazo máximo menor que o mínimo.", fields: { etaMax: "Inválido." } };
  const values = { name: d.name, feeCents: fee, minOrderCents: min, etaMinMinutes: etaMin, etaMaxMinutes: etaMax, active: bool(fd, "active") };
  if (d.id) await db.update(schema.neighborhoods).set(values).where(eq(schema.neighborhoods.id, d.id));
  else await db.insert(schema.neighborhoods).values({ ...values, city: (await getSettings()).address.city || null });
  await audit(user, d.id ? "neighborhood_update" : "neighborhood_create", "neighborhood", d.id, { name: d.name, fee });
  revalidatePath("/", "layout");
  return { ok: true, message: "Bairro salvo." };
}

export async function deleteNeighborhoodAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("delivery");
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return { error: "Bairro inválido." };
  await db.delete(schema.neighborhoods).where(eq(schema.neighborhoods.id, id.data));
  await audit(user, "neighborhood_delete", "neighborhood", id.data);
  revalidatePath("/", "layout");
  return { ok: true, message: "Bairro excluído." };
}

/** Substitui todos os horários de funcionamento. */
export async function saveHoursAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("delivery");
  const rows: { dayOfWeek: number; opensAt: string; closesAt: string }[] = [];
  const re = /^([01]\d|2[0-3]):[0-5]\d$/;
  for (let d = 0; d < 7; d++) {
    for (let slot = 0; slot < 2; slot++) {
      if (fd.get(`open_${d}_${slot}`) !== "on") continue;
      const o = String(fd.get(`from_${d}_${slot}`) ?? "");
      const c = String(fd.get(`to_${d}_${slot}`) ?? "");
      if (!re.test(o) || !re.test(c)) return { error: "Horário inválido. Use HH:MM.", fields: { [`from_${d}_${slot}`]: "Formato HH:MM" } };
      if (o === c) return { error: "Abertura e fechamento iguais.", fields: { [`to_${d}_${slot}`]: "Inválido." } };
      rows.push({ dayOfWeek: d, opensAt: o, closesAt: c });
    }
  }
  await db.transaction(async (tx) => {
    await tx.delete(schema.businessHours);
    if (rows.length) await tx.insert(schema.businessHours).values(rows);
  });
  await audit(user, "hours_update", "business_hours", null, { count: rows.length });
  revalidatePath("/", "layout");
  return { ok: true, message: rows.length ? "Horários salvos." : "Horários removidos — a loja passa a ser controlada só pelo botão de pausar pedidos." };
}

export async function saveOrderingAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("delivery");
  const s = await getSettings();
  const n = (k: string, min: number, max: number, def: number) => {
    const v = Math.round(Number(fd.get(k)));
    return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def;
  };
  const minOrder = parseMoney(String(fd.get("minOrder") || "0"));
  if (minOrder === null || minOrder < 0) return { error: "Pedido mínimo inválido.", fields: { minOrder: "Valor inválido." } };
  const pickupEta = String(fd.get("pickupEta") ?? "").trim();
  const ordering = {
    ...s.ordering,
    deliveryEnabled: bool(fd, "deliveryEnabled"),
    pickupEnabled: bool(fd, "pickupEnabled"),
    pickupEtaMinutes: pickupEta ? n("pickupEta", 0, 600, 30) : null,
    minOrderCents: minOrder,
    schedulingEnabled: bool(fd, "schedulingEnabled"),
    schedulingMaxDays: n("schedulingMaxDays", 0, 14, 2),
    schedulingLeadMinutes: n("schedulingLeadMinutes", 0, 1440, 60),
    slotMinutes: n("slotMinutes", 10, 240, 30),
    maxQuantityPerItem: n("maxQuantityPerItem", 1, 99, 20),
    closedMessage: String(fd.get("closedMessage") ?? "").trim().slice(0, 200),
  };
  if (!ordering.deliveryEnabled && !ordering.pickupEnabled) return { error: "Habilite ao menos entrega ou retirada." };
  await saveSettings({ ordering });
  await audit(user, "ordering_update", "settings");
  revalidatePath("/", "layout");
  return { ok: true, message: "Regras de pedido salvas." };
}
