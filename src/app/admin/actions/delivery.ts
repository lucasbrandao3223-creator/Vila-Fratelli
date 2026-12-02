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
  const openFeeRaw = String(fd.get("openDeliveryFee") ?? "").trim();
  const openFee = openFeeRaw ? parseMoney(openFeeRaw.replace(/^r\$\s*/i, "")) : null;
  if (openFeeRaw && (openFee === null || openFee < 0 || openFee > 100000)) return { error: "Taxa de entrega inválida.", fields: { openDeliveryFee: "Valor inválido." } };
  const ordering = {
    ...s.ordering,
    deliveryEnabled: bool(fd, "deliveryEnabled"),
    pickupEnabled: bool(fd, "pickupEnabled"),
    pickupEtaMinutes: pickupEta ? n("pickupEta", 0, 600, 30) : null,
    minOrderCents: minOrder,
    openDeliveryFeeCents: fd.has("openDeliveryFee") ? openFee : s.ordering.openDeliveryFeeCents,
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

/** Linha "Bairro; taxa; prazo; pedido mínimo" → dados do bairro (null se inválida). */
export type BulkLine = { name: string; feeCents: number; etaMin: number | null; etaMax: number | null; minOrderCents: number };
function parseBulkLine(line: string): BulkLine | string {
  const parts = line.split(/[;\t|]/).map((p) => p.trim());
  const name = (parts[0] ?? "").replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 80) return "nome do bairro inválido";
  const fee = parseMoney((parts[1] || "0").replace(/^r\$\s*/i, ""));
  if (fee === null || fee < 0) return "taxa inválida";
  let etaMin: number | null = null;
  let etaMax: number | null = null;
  if (parts[2]) {
    const m = parts[2].match(/^(\d{1,3})\s*(?:[-–a]\s*(\d{1,3}))?/i);
    if (!m) return "prazo inválido (use ex.: 40-60)";
    etaMin = Number(m[1]);
    etaMax = m[2] ? Number(m[2]) : etaMin;
    if (etaMax < etaMin) return "prazo máximo menor que o mínimo";
  }
  const min = parseMoney((parts[3] || "0").replace(/^r\$\s*/i, ""));
  if (min === null || min < 0) return "pedido mínimo inválido";
  return { name, feeCents: fee, etaMin, etaMax, minOrderCents: min };
}

/** Cadastra ou atualiza vários bairros de uma vez (um por linha). Bairro com o mesmo nome é atualizado. */
export async function bulkNeighborhoodsAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("delivery");
  const raw = String(fd.get("lines") ?? "").slice(0, 20000);
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { error: "Cole pelo menos um bairro (um por linha).", fields: { lines: "Obrigatório." } };
  if (lines.length > 300) return { error: "No máximo 300 bairros por vez.", fields: { lines: "Muitas linhas." } };
  const parsed: BulkLine[] = [];
  for (const [i, l] of lines.entries()) {
    const r = parseBulkLine(l);
    if (typeof r === "string") return { error: `Linha ${i + 1} (“${l.slice(0, 40)}”): ${r}.`, fields: { lines: `Linha ${i + 1}: ${r}.` } };
    parsed.push(r);
  }
  const key = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  const city = (await getSettings()).address.city || null;
  const existing = await db.select().from(schema.neighborhoods);
  let created = 0;
  let updated = 0;
  await db.transaction(async (tx) => {
    for (const n of parsed) {
      const values = { name: n.name, feeCents: n.feeCents, minOrderCents: n.minOrderCents, etaMinMinutes: n.etaMin, etaMaxMinutes: n.etaMax, active: true };
      const found = existing.find((e) => key(e.name) === key(n.name));
      if (found) {
        await tx.update(schema.neighborhoods).set(values).where(eq(schema.neighborhoods.id, found.id));
        updated++;
      } else {
        await tx.insert(schema.neighborhoods).values({ ...values, city });
        existing.push({ id: "", createdAt: new Date(), city, ...values });
        created++;
      }
    }
  });
  await audit(user, "neighborhood_bulk", "neighborhood", null, { created, updated });
  revalidatePath("/", "layout");
  return { ok: true, message: `${created} bairro(s) adicionado(s) e ${updated} atualizado(s).` };
}
