"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { clientIp } from "@/lib/auth/request";
import { destroySession, getCurrentUser, requireCustomer } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/crypto";
import { login, register, requestPasswordReset, resetPassword } from "@/lib/services/auth";
import { anonymizeUser, toggleFavorite } from "@/lib/services/customers";
import { emailSchema, fieldErrors, passwordSchema, phoneSchema, uuid } from "@/lib/validation/schemas";
import { onlyDigits } from "@/lib/utils";
import { isStaff } from "@/lib/auth/permissions";

export type FormState = { ok?: boolean; error?: string; message?: string; fields?: Record<string, string>; values?: Record<string, string> } | null;

/** Valores reenviados ao formulário após erro (nunca senhas). */
function keep(fd: FormData, keys: string[]) {
  return Object.fromEntries(keys.map((k) => [k, String(fd.get(k) ?? "").slice(0, 200)]));
}

/** Evita redirecionamento aberto: só caminhos internos. */
function safeNext(v: FormDataEntryValue | null, fallback = "/conta") {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : fallback;
}

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = z.object({ email: emailSchema, password: z.string().min(1, "Informe a senha.").max(128) }).safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return { error: "Verifique os campos.", fields: fieldErrors(parsed.error), values: keep(fd, ["email"]) };
  const r = await login(parsed.data.email, parsed.data.password, await clientIp());
  if (!r.ok && r.needs2fa) return { error: "Esta conta usa verificação em duas etapas: entre pelo login do painel (/admin/login).", values: keep(fd, ["email"]) };
  if (!r.ok) return { error: r.error, values: keep(fd, ["email"]) };
  redirect(isStaff(r.role) && !fd.get("next") ? "/admin" : safeNext(fd.get("next")));
}

export async function registerAction(_: FormState, fd: FormData): Promise<FormState> {
  if (fd.get("website")) return { error: "Não foi possível criar a conta. Tente novamente." }; // campo pega-robô preenchido
  const parsed = z
    .object({
      name: z.string().trim().min(3, "Informe seu nome completo.").max(80),
      email: emailSchema,
      phone: phoneSchema,
      password: passwordSchema,
      terms: z.literal("on", { message: "É preciso aceitar os termos e a política de privacidade." }),
    })
    .safeParse(Object.fromEntries(fd));
  const values = keep(fd, ["name", "email", "phone"]);
  if (!parsed.success) return { error: "Verifique os campos destacados.", fields: fieldErrors(parsed.error), values };
  const r = await register({ ...parsed.data, marketingOptIn: fd.get("marketing") === "on" }, await clientIp());
  if (!r.ok) return { error: r.error, values };
  redirect(safeNext(fd.get("next")));
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}

export async function forgotPasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = emailSchema.safeParse(fd.get("email"));
  if (!parsed.success) return { error: "Informe um e-mail válido.", fields: { email: "E-mail inválido." } };
  await requestPasswordReset(parsed.data, await clientIp());
  return { ok: true, message: "Se houver uma conta com este e-mail, você receberá um link para redefinir a senha em instantes." };
}

export async function resetPasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = z
    .object({ token: z.string().min(20).max(100), password: passwordSchema, confirm: z.string() })
    .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "As senhas não conferem." })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Verifique os campos.", fields: fieldErrors(parsed.error) };
  const r = await resetPassword(parsed.data.token, parsed.data.password);
  if (!r.ok) return { error: r.error };
  return { ok: true, message: "Senha alterada! Você já pode entrar com a nova senha." };
}

export async function updateProfileAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireCustomer();
  const parsed = z
    .object({
      name: z.string().trim().min(3, "Informe seu nome.").max(80),
      phone: phoneSchema,
      favoriteFulfillment: z.enum(["delivery", "pickup", ""]).optional(),
      favoritePayment: z.enum(["pix", "pix_on_delivery", "cash", "card_on_delivery", "online", ""]).optional(),
      prefNotes: z.string().trim().max(300).optional(),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Verifique os campos.", fields: fieldErrors(parsed.error) };
  const d = parsed.data;
  await db
    .update(schema.users)
    .set({
      name: d.name,
      phone: d.phone,
      marketingOptIn: fd.get("marketing") === "on",
      preferences: { favoriteFulfillment: d.favoriteFulfillment || undefined, favoritePayment: d.favoritePayment || undefined, notes: d.prefNotes || undefined },
      updatedAt: new Date(),
    })
    .where(eq(schema.users.id, user.id));
  revalidatePath("/conta");
  return { ok: true, message: "Dados atualizados." };
}

export async function changePasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireCustomer();
  const parsed = z
    .object({ current: z.string().min(1, "Informe a senha atual."), password: passwordSchema, confirm: z.string() })
    .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "As senhas não conferem." })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Verifique os campos.", fields: fieldErrors(parsed.error) };
  const row = await db.query.users.findFirst({ where: eq(schema.users.id, user.id) });
  if (!row || !(await verifyPassword(row.passwordHash, parsed.data.current))) return { error: "Senha atual incorreta.", fields: { current: "Senha atual incorreta." } };
  await db.update(schema.users).set({ passwordHash: await hashPassword(parsed.data.password) }).where(eq(schema.users.id, user.id));
  return { ok: true, message: "Senha alterada com sucesso." };
}

const addressInput = z.object({
  label: z.string().trim().min(1).max(30).default("Casa"),
  cep: z.string().optional().transform((v) => onlyDigits(v) || null),
  street: z.string().trim().min(3, "Informe a rua.").max(160),
  number: z.string().trim().min(1, "Informe o número.").max(20),
  complement: z.string().trim().max(80).optional(),
  neighborhoodId: uuid,
  reference: z.string().trim().max(120).optional(),
});

export async function addAddressAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireCustomer();
  const parsed = addressInput.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Verifique os campos.", fields: fieldErrors(parsed.error) };
  const n = await db.query.neighborhoods.findFirst({ where: and(eq(schema.neighborhoods.id, parsed.data.neighborhoodId), eq(schema.neighborhoods.active, true)) });
  if (!n) return { error: "Bairro não atendido.", fields: { neighborhoodId: "Selecione um bairro atendido." } };
  const existing = await db.select({ id: schema.addresses.id }).from(schema.addresses).where(eq(schema.addresses.userId, user.id));
  if (existing.length >= 10) return { error: "Limite de 10 endereços atingido." };
  await db.insert(schema.addresses).values({ ...parsed.data, complement: parsed.data.complement || null, reference: parsed.data.reference || null, userId: user.id, neighborhoodName: n.name, isDefault: existing.length === 0 });
  revalidatePath("/conta/enderecos");
  return { ok: true, message: "Endereço salvo." };
}

export async function deleteAddressAction(fd: FormData) {
  const user = await requireCustomer();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return;
  await db.delete(schema.addresses).where(and(eq(schema.addresses.id, id.data), eq(schema.addresses.userId, user.id)));
  revalidatePath("/conta/enderecos");
}

export async function setDefaultAddressAction(fd: FormData) {
  const user = await requireCustomer();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return;
  await db.transaction(async (tx) => {
    await tx.update(schema.addresses).set({ isDefault: false }).where(eq(schema.addresses.userId, user.id));
    await tx.update(schema.addresses).set({ isDefault: true }).where(and(eq(schema.addresses.id, id.data), eq(schema.addresses.userId, user.id)));
  });
  revalidatePath("/conta/enderecos");
}

export async function toggleFavoriteAction(productId: string): Promise<{ ok: boolean; favorite?: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Entre na sua conta para favoritar." };
  const id = uuid.safeParse(productId);
  if (!id.success) return { ok: false, error: "Produto inválido." };
  try {
    const favorite = await toggleFavorite(user.id, id.data);
    revalidatePath("/conta/favoritos");
    return { ok: true, favorite };
  } catch {
    return { ok: false, error: "Não foi possível atualizar os favoritos." };
  }
}

export async function toggleFavoriteOrderAction(fd: FormData) {
  const user = await requireCustomer();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return;
  const order = await db.query.orders.findFirst({ where: and(eq(schema.orders.id, id.data), eq(schema.orders.userId, user.id)) });
  if (!order) return;
  await db.update(schema.orders).set({ isFavorite: !order.isFavorite }).where(eq(schema.orders.id, order.id));
  revalidatePath("/conta/pedidos");
  revalidatePath("/conta");
}

export async function deleteAccountAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireCustomer();
  if (isStaff(user.role)) return { error: "Contas da equipe devem ser removidas por um administrador no painel." };
  const row = await db.query.users.findFirst({ where: eq(schema.users.id, user.id) });
  if (!row || !(await verifyPassword(row.passwordHash, String(fd.get("password") ?? "")))) return { error: "Senha incorreta." };
  await anonymizeUser(user.id);
  redirect("/?conta=excluida");
}
