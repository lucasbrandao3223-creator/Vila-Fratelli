"use server";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { rateLimit } from "@/lib/auth/rate-limit";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { clientIp } from "@/lib/auth/request";
import { createSession, destroySession, getCurrentUser, requireStaff } from "@/lib/auth/session";
import { login } from "@/lib/services/auth";
import { isStaff } from "@/lib/auth/permissions";
import { emailSchema } from "@/lib/validation/schemas";
import { audit } from "@/lib/services/audit";
import { getSettings, saveSettings } from "@/lib/services/settings";
import type { AdminState } from "@/components/admin/action-form";

export type AdminLoginState = (AdminState & { email?: string; needs2fa?: boolean }) | null;
const TICKET_COOKIE = "vf_2fa";

export async function adminLoginAction(_: AdminLoginState, fd: FormData): Promise<AdminLoginState> {
  const email = String(fd.get("email") ?? "").slice(0, 120);
  const parsed = z.object({ email: emailSchema, password: z.string().min(1).max(128) }).safeParse({ email, password: fd.get("password") });
  if (!parsed.success) return { error: "Informe e-mail e senha.", email };
  const r = await login(parsed.data.email, parsed.data.password, await clientIp());
  if (!r.ok && r.needs2fa) {
    // senha certa: guarda um passe de 5 minutos e pede o código do aplicativo
    const { makeTicket } = await import("@/lib/services/two-factor");
    (await cookies()).set(TICKET_COOKIE, await makeTicket(r.needs2fa), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/admin", maxAge: 300 });
    return { needs2fa: true, email };
  }
  if (!r.ok) return { error: r.error, email };
  if (!isStaff(r.role)) {
    await destroySession();
    return { error: "Acesso restrito à equipe da pizzaria.", email };
  }
  const u = await getCurrentUser();
  await audit(u, "login", "session");
  redirect("/admin");
}

/** Segundo passo do login: código do aplicativo autenticador (ou código de recuperação). */
export async function adminVerify2faAction(_: AdminLoginState, fd: FormData): Promise<AdminLoginState> {
  const jar = await cookies();
  const { readTicket, verifyTwoFactor } = await import("@/lib/services/two-factor");
  const userId = await readTicket(jar.get(TICKET_COOKIE)?.value);
  if (!userId) return { error: "O tempo para digitar o código acabou. Entre com e-mail e senha de novo." };
  const lim = await rateLimit(`2fa:${userId}`, 6, 10 * 60);
  if (!lim.ok) return { needs2fa: true, error: "Muitas tentativas. Aguarde alguns minutos." };
  const code = String(fd.get("code") ?? "").trim().slice(0, 20);
  if (!(await verifyTwoFactor(userId, code))) return { needs2fa: true, error: "Código incorreto. Confira o aplicativo e tente de novo." };
  const user = await db.query.users.findFirst({ where: eq(schema.users.id, userId) });
  if (!user || !user.active || !isStaff(user.role)) return { error: "Acesso restrito à equipe da pizzaria." };
  jar.delete({ name: TICKET_COOKIE, path: "/admin" });
  await createSession(user);
  await audit({ id: user.id, name: user.name }, "login", "session", null, { twoFactor: true });
  redirect("/admin");
}

export async function adminLogoutAction() {
  const u = await getCurrentUser();
  if (u) await audit(u, "logout", "session");
  await destroySession();
  redirect("/admin/login");
}

/** Abrir/pausar o recebimento de pedidos rapidamente pelo topo do painel. */
export async function toggleStoreAction(fd: FormData) {
  const user = await requireStaff("orders");
  const open = fd.get("open") === "1";
  const s = await getSettings();
  await saveSettings({ ordering: { ...s.ordering, acceptingOrders: open } });
  await audit(user, open ? "store_open" : "store_close", "settings");
  revalidatePath("/", "layout");
}

// ───────── Notificações no aparelho (Web Push) ─────────

export async function pushKeyAction() {
  await requireStaff("orders");
  const { pushPublicKey } = await import("@/lib/services/push");
  return pushPublicKey();
}

export async function savePushAction(sub: { endpoint: string; keys: { p256dh: string; auth: string } }) {
  const user = await requireStaff("orders");
  const ok = z.object({ endpoint: z.url().max(1000), keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(8).max(100) }) }).safeParse(sub);
  if (!ok.success || !ok.data.endpoint.startsWith("https://")) return { ok: false };
  const { savePushSubscription } = await import("@/lib/services/push");
  const { userAgent } = await import("@/lib/auth/request");
  await savePushSubscription(user.id, ok.data, await userAgent());
  await audit(user, "push_subscribe", "user", user.id);
  return { ok: true };
}

export async function removePushAction(endpoint: string) {
  await requireStaff("orders");
  const { removePushSubscription } = await import("@/lib/services/push");
  if (typeof endpoint === "string" && endpoint.length < 1000) await removePushSubscription(endpoint);
  return { ok: true };
}

export async function testPushAction() {
  const user = await requireStaff("orders");
  const { notifyStaff } = await import("@/lib/services/push");
  const sent = await notifyStaff({ title: "Notificações funcionando ✅", body: `Enviado por ${user.name.split(" ")[0]}. Quando chegar pedido novo, o aviso aparece assim.`, url: "/admin/cozinha", tag: "conferir" });
  return { sent };
}

// ───────── Verificação em duas etapas: ativar / desativar ─────────

export type TwoFactorState = { error?: string; qr?: string; secret?: string; recovery?: string[]; ok?: boolean; message?: string } | null;

export async function start2faAction(): Promise<TwoFactorState> {
  const user = await requireStaff("dashboard");
  const { startTwoFactorSetup } = await import("@/lib/services/two-factor");
  try {
    const { qr, secret } = await startTwoFactorSetup(user.id, user.email);
    return { qr, secret };
  } catch {
    return { error: "A verificação em duas etapas já está ativa." };
  }
}

export async function confirm2faAction(_: TwoFactorState, fd: FormData): Promise<TwoFactorState> {
  const user = await requireStaff("dashboard");
  const lim = await rateLimit(`2fa-setup:${user.id}`, 10, 10 * 60);
  if (!lim.ok) return { error: "Muitas tentativas. Aguarde alguns minutos." };
  const { confirmTwoFactor } = await import("@/lib/services/two-factor");
  const recovery = await confirmTwoFactor(user.id, String(fd.get("code") ?? ""));
  if (!recovery) return { error: "Código incorreto. Confira se o horário do celular está certo e tente o código que aparece agora." };
  await audit(user, "2fa_enable", "user", user.id);
  revalidatePath("/admin/seguranca");
  return { ok: true, recovery };
}

export async function disable2faAction(_: TwoFactorState, fd: FormData): Promise<TwoFactorState> {
  const user = await requireStaff("dashboard");
  const lim = await rateLimit(`2fa-off:${user.id}`, 6, 10 * 60);
  if (!lim.ok) return { error: "Muitas tentativas. Aguarde alguns minutos." };
  const { disableTwoFactor, verifyTwoFactor } = await import("@/lib/services/two-factor");
  if (!(await verifyTwoFactor(user.id, String(fd.get("code") ?? "")))) return { error: "Código incorreto." };
  await disableTwoFactor(user.id);
  await audit(user, "2fa_disable", "user", user.id);
  revalidatePath("/admin/seguranca");
  return { ok: true, message: "Verificação em duas etapas desativada." };
}

/** Administrador desliga a verificação de alguém da equipe que perdeu o celular. */
export async function reset2faForStaffAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("team");
  const id = String(fd.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) return { error: "Usuário inválido." };
  const { disableTwoFactor } = await import("@/lib/services/two-factor");
  await disableTwoFactor(id);
  await audit(user, "2fa_reset", "user", id);
  revalidatePath("/admin/equipe");
  return { ok: true, message: "Verificação em duas etapas desligada para esta pessoa. Peça para ela ativar de novo." };
}
