"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { and, eq, ne, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireStaff, destroyAllSessions } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/crypto";
import { createPasswordResetLink } from "@/lib/services/auth";
import { audit } from "@/lib/services/audit";
import { getSettings, saveSettings } from "@/lib/services/settings";
import { saveImage, UploadError } from "@/lib/services/storage";
import { emailSchema, fieldErrors, passwordSchema, uuid } from "@/lib/validation/schemas";
import { onlyDigits } from "@/lib/utils";
import type { AdminState } from "@/components/admin/action-form";

const bool = (fd: FormData, k: string) => fd.get(k) === "on";
const str = (fd: FormData, k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max);

// ───────── Avaliações ─────────

export async function moderateReviewAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("reviews");
  const parsed = z.object({ id: uuid, status: z.enum(["approved", "rejected", "pending"]), reply: z.string().trim().max(600).optional() }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Dados inválidos." };
  await db.update(schema.reviews).set({ status: parsed.data.status, reply: parsed.data.reply || null }).where(eq(schema.reviews.id, parsed.data.id));
  await audit(user, `review_${parsed.data.status}`, "review", parsed.data.id);
  revalidatePath("/", "layout");
  return { ok: true, message: parsed.data.status === "approved" ? "Avaliação publicada." : parsed.data.status === "rejected" ? "Avaliação ocultada." : "Avaliação atualizada." };
}

// ───────── Configurações ─────────

export async function saveSettingsAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("settings");
  const section = String(fd.get("section") ?? "");
  const s = await getSettings();
  try {
    if (section === "store") {
      let logoUrl = s.store.logoUrl;
      const file = fd.get("logo");
      if (file instanceof File && file.size > 0) logoUrl = await saveImage(file, "brand");
      if (bool(fd, "removeLogo")) logoUrl = "";
      await saveSettings({
        store: {
          ...s.store,
          name: str(fd, "name", 80),
          shortName: str(fd, "shortName", 40),
          slogan: str(fd, "slogan", 160),
          description: str(fd, "description", 600),
          aboutTitle: str(fd, "aboutTitle", 120),
          aboutText: str(fd, "aboutText", 3000),
          foundedYear: onlyDigits(str(fd, "foundedYear", 4)),
          logoUrl,
        },
      });
    } else if (section === "contact") {
      const phone = (k: string) => {
        const d = onlyDigits(str(fd, k, 20));
        return d.length >= 10 && d.length <= 13 ? d : "";
      };
      const email = str(fd, "email", 120);
      if (email && !emailSchema.safeParse(email).success) return { error: "E-mail inválido.", fields: { email: "E-mail inválido." } };
      if (str(fd, "whatsapp", 20) && !phone("whatsapp")) return { error: "WhatsApp inválido (use DDD + número).", fields: { whatsapp: "Número inválido." } };
      await saveSettings({ contact: { whatsapp: phone("whatsapp"), phone: phone("phone"), email, instagram: str(fd, "instagram", 120), facebook: str(fd, "facebook", 200) } });
    } else if (section === "address") {
      const mapsUrl = str(fd, "mapsUrl", 500);
      if (mapsUrl && !/^https:\/\//.test(mapsUrl)) return { error: "O link do mapa deve começar com https://", fields: { mapsUrl: "Link inválido." } };
      await saveSettings({
        address: {
          street: str(fd, "street", 160),
          number: str(fd, "number", 20),
          complement: str(fd, "complement", 80),
          neighborhood: str(fd, "neighborhood", 80),
          city: str(fd, "city", 80),
          state: str(fd, "state", 2).toUpperCase(),
          cep: str(fd, "cep", 9),
          mapsUrl,
        },
      });
    } else if (section === "payments") {
      const pixEnabled = bool(fd, "pixEnabled");
      const pixKey = str(fd, "pixKey", 140);
      if (pixEnabled && !pixKey) return { error: "Informe a chave Pix para habilitar Pix.", fields: { pixKey: "Obrigatória." } };
      const keyType = z.enum(["cpf", "cnpj", "email", "phone", "random"]).catch("random").parse(fd.get("pixKeyType"));
      await saveSettings({
        payments: {
          pixEnabled,
          pixKeyType: keyType,
          pixKey,
          pixMerchantName: str(fd, "pixMerchantName", 25),
          pixMerchantCity: str(fd, "pixMerchantCity", 15),
          cashEnabled: bool(fd, "cashEnabled"),
          pixOnDeliveryEnabled: bool(fd, "pixOnDeliveryEnabled"),
          cardOnDeliveryEnabled: bool(fd, "cardOnDeliveryEnabled"),
          cardBrandsNote: str(fd, "cardBrandsNote", 160),
          onlineEnabled: bool(fd, "onlineEnabled"),
        },
        ordering: { ...s.ordering, halfHalfRule: fd.get("halfHalfRule") === "average" ? "average" : "max" },
      });
    } else if (section === "integrations") {
      const id = (k: string, re: RegExp) => {
        const v = str(fd, k, 30);
        return re.test(v) ? v : "";
      };
      await saveSettings({
        analytics: {
          ga4Id: id("ga4Id", /^G-[A-Z0-9]{4,20}$/),
          gtmId: id("gtmId", /^GTM-[A-Z0-9]{4,20}$/),
          metaPixelId: id("metaPixelId", /^\d{6,20}$/),
          googleSiteVerification: str(fd, "googleSiteVerification", 100).replace(/[^A-Za-z0-9_-]/g, ""),
        },
        notifications: { whatsappAutoStatus: bool(fd, "whatsappAutoStatus"), emailOrderConfirmation: bool(fd, "emailOrderConfirmation") },
      });
    } else if (section === "seo") {
      await saveSettings({ seo: { title: str(fd, "title", 70), description: str(fd, "description", 170), keywords: str(fd, "keywords", 300) } });
    } else if (section === "legal") {
      const email = str(fd, "privacyEmail", 120);
      if (email && !emailSchema.safeParse(email).success) return { error: "E-mail inválido.", fields: { privacyEmail: "E-mail inválido." } };
      const days = Number(fd.get("refundDays"));
      await saveSettings({
        legal: {
          companyName: str(fd, "companyName", 120),
          cnpj: str(fd, "cnpj", 20),
          privacyEmail: email,
          privacyOfficer: str(fd, "privacyOfficer", 120),
          refundDays: String(fd.get("refundDays") ?? "").trim() && Number.isInteger(days) && days >= 1 && days <= 60 ? days : null,
          sellsAlcohol: bool(fd, "sellsAlcohol"),
        },
      });
    } else if (section === "automation") {
      const num = (k: string, min: number, max: number, def: number) => {
        const n = Number(fd.get(k));
        return Number.isFinite(n) && String(fd.get(k) ?? "").trim() !== "" ? Math.min(max, Math.max(min, Math.round(n))) : def;
      };
      await saveSettings({
        automation: {
          enabled: bool(fd, "enabled"),
          confirmAfter: num("confirmAfter", 0, 120, s.automation.confirmAfter),
          preparingAfter: num("preparingAfter", 0, 240, s.automation.preparingAfter),
          readyAfter: num("readyAfter", 1, 240, s.automation.readyAfter),
          deliveryMinutes: num("deliveryMinutes", 1, 240, s.automation.deliveryMinutes),
          autoDeliver: bool(fd, "autoDeliver"),
          waitPixPayment: bool(fd, "waitPixPayment"),
        },
      });
    } else if (section === "reviews") {
      const url = str(fd, "googleReviewUrl", 500);
      if (url && !/^https:\/\/[^\s]+$/.test(url)) return { error: "O link deve começar com https://", fields: { googleReviewUrl: "Link inválido." } };
      await saveSettings({ reviews: { googleReviewUrl: url } });
    } else if (section === "assistant") {
      await saveSettings({ assistant: { enabled: bool(fd, "enabled"), extraInfo: str(fd, "extraInfo", 3000) } });
    } else if (section === "maintenance") {
      await saveSettings({ maintenance: { enabled: bool(fd, "enabled"), message: str(fd, "message", 300) } });
    } else if (section === "publish") {
      await saveSettings({ meta: { ...s.meta, demoData: !bool(fd, "reviewed") } });
    } else return { error: "Seção inválida." };
  } catch (e) {
    if (e instanceof UploadError) return { error: e.message };
    throw e;
  }
  await audit(user, "settings_update", "settings", section);
  revalidatePath("/", "layout");
  return { ok: true, message: "Configurações salvas." };
}

// ───────── Equipe ─────────

const roleSchema = z.enum(["attendant", "manager", "admin"]);

export async function createStaffAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("team");
  const parsed = z.object({ name: z.string().trim().min(3, "Informe o nome.").max(80), email: emailSchema, role: roleSchema, password: passwordSchema }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Verifique os campos.", fields: fieldErrors(parsed.error) };
  const d = parsed.data;
  const exists = await db.query.users.findFirst({ where: sql`lower(${schema.users.email}) = ${d.email}` });
  if (exists) {
    if (exists.role !== "customer") return { error: "Este e-mail já pertence à equipe.", fields: { email: "Já cadastrado." } };
    await db.update(schema.users).set({ role: d.role }).where(eq(schema.users.id, exists.id));
    await destroyAllSessions(exists.id);
    await audit(user, "staff_promote", "user", exists.id, { role: d.role });
    revalidatePath("/admin/equipe");
    return { ok: true, message: "Cliente existente promovido à equipe (a senha dele foi mantida)." };
  }
  const [u] = await db.insert(schema.users).values({ name: d.name, email: d.email, role: d.role, passwordHash: await hashPassword(d.password) }).returning();
  await audit(user, "staff_create", "user", u!.id, { role: d.role, email: d.email });
  revalidatePath("/admin/equipe");
  return { ok: true, message: "Membro da equipe criado. Compartilhe a senha inicial de forma segura." };
}

export async function updateStaffAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("team");
  const parsed = z.object({ id: uuid, role: z.enum(["customer", "attendant", "manager", "admin"]) }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Dados inválidos." };
  const { id, role } = parsed.data;
  const active = bool(fd, "active");
  if (id === user.id && (role !== "admin" || !active)) return { error: "Você não pode remover seu próprio acesso de administrador." };
  if (role !== "admin" || !active) {
    const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.users).where(and(eq(schema.users.role, "admin"), eq(schema.users.active, true), ne(schema.users.id, id)));
    const target = await db.query.users.findFirst({ where: eq(schema.users.id, id) });
    if (target?.role === "admin" && Number(r?.n ?? 0) === 0) return { error: "É preciso manter ao menos um administrador ativo." };
  }
  await db.update(schema.users).set({ role, active, updatedAt: new Date() }).where(eq(schema.users.id, id));
  await destroyAllSessions(id); // força novo login com as permissões atualizadas
  await audit(user, "staff_update", "user", id, { role, active });
  revalidatePath("/admin/equipe");
  return { ok: true, message: role === "customer" ? "Acesso ao painel removido." : "Permissões atualizadas." };
}

export async function resetStaffPasswordAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("team");
  const parsed = z.object({ id: uuid, password: passwordSchema }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Senha inválida: mínimo 8 caracteres com letras e números.", fields: fieldErrors(parsed.error) };
  await db.update(schema.users).set({ passwordHash: await hashPassword(parsed.data.password), failedLogins: 0, lockedUntil: null }).where(eq(schema.users.id, parsed.data.id));
  await destroyAllSessions(parsed.data.id);
  await audit(user, "staff_password_reset", "user", parsed.data.id);
  return { ok: true, message: "Senha redefinida. A pessoa precisará entrar novamente." };
}

// ───────── Clientes ─────────

export type ResetLinkState = { error?: string; link?: string } | null;

/** Gera um link de nova senha para o cliente (enviado pela equipe por WhatsApp). */
export async function customerResetLinkAction(_: ResetLinkState, fd: FormData): Promise<ResetLinkState> {
  const user = await requireStaff("customers");
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return { error: "Cliente inválido." };
  const u = await db.query.users.findFirst({ where: and(eq(schema.users.id, id.data), eq(schema.users.role, "customer")) });
  if (!u || !u.active || u.anonymizedAt) return { error: "Esta conta não pode redefinir a senha." };
  const link = await createPasswordResetLink(u);
  await audit(user, "customer_reset_link", "user", u.id);
  return { link };
}

export async function toggleCustomerAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("customers");
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return { error: "Cliente inválido." };
  const [u] = await db.update(schema.users).set({ active: sql`not ${schema.users.active}` }).where(and(eq(schema.users.id, id.data), eq(schema.users.role, "customer"))).returning();
  if (!u) return { error: "Cliente não encontrado." };
  if (!u.active) await destroyAllSessions(u.id);
  await audit(user, u.active ? "customer_enable" : "customer_block", "user", u.id);
  revalidatePath(`/admin/clientes/${u.id}`);
  return { ok: true, message: u.active ? "Conta reativada." : "Conta bloqueada." };
}

// ───────── Ajustes recomendados ─────────

export async function applyAdjustmentsAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("settings");
  const ids = fd.getAll("adj").map(String).filter((x) => /^[a-z]{2,20}$/.test(x));
  if (!ids.length) return { error: "Marque pelo menos um ajuste." };
  const { applyAdjustments } = await import("@/lib/services/adjustments");
  const done = await applyAdjustments(ids);
  await audit(user, "adjustments_apply", "settings", null, { done });
  revalidatePath("/", "layout");
  return done.length ? { ok: true, message: `Ajustes aplicados: ${done.join("; ")}.` } : { error: "Nenhum ajuste pôde ser aplicado agora." };
}

// ───────── Relógio da automação (a cada minuto) ─────────

export async function enableClockAction(): Promise<AdminState> {
  const user = await requireStaff("settings");
  const { enableSupabaseClock } = await import("@/lib/services/realtime-clock");
  try {
    await enableSupabaseClock();
  } catch (e) {
    return { error: e instanceof Error ? `${e.message} Use a opção 2 abaixo (serviço externo gratuito).` : "Não foi possível ativar." };
  }
  await audit(user, "clock_enable", "settings", "pg_cron");
  revalidatePath("/admin/configuracoes");
  return { ok: true, message: "Relógio ligado: os pedidos avançam a cada minuto, mesmo com o site fechado." };
}

export async function disableClockAction(): Promise<AdminState> {
  const user = await requireStaff("settings");
  const { disableSupabaseClock } = await import("@/lib/services/realtime-clock");
  await disableSupabaseClock();
  await audit(user, "clock_disable", "settings", "pg_cron");
  revalidatePath("/admin/configuracoes");
  return { ok: true, message: "Relógio desligado." };
}

/** Envia um e-mail para o próprio administrador, para conferir se o e-mail automático está funcionando. */
export async function verifyEmailAction(): Promise<AdminState> {
  const user = await requireStaff("settings");
  const { emailConfigured, sendEmail } = await import("@/lib/services/email");
  if (!emailConfigured()) return { error: "O e-mail ainda não está configurado no servidor (veja os passos abaixo)." };
  const ok = await sendEmail(user.email, "E-mail automático funcionando ✅", `Olá, ${user.name.split(" ")[0]}!\nOs e-mails automáticos da Vila Fratelli estão funcionando: confirmação de pedido, avisos de entrega e “esqueci minha senha”.`);
  return ok ? { ok: true, message: `E-mail enviado para ${user.email}. Confira a caixa de entrada (e o spam).` } : { error: "O servidor de e-mail recusou o envio. Confira usuário e senha de app nas variáveis da Vercel." };
}
