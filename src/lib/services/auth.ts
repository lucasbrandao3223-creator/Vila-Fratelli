import "server-only";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { dummyVerify, hashPassword, randomToken, sha256, verifyPassword } from "@/lib/auth/crypto";
import { rateLimit, resetRateLimit } from "@/lib/auth/rate-limit";
import { createSession, destroyAllSessions } from "@/lib/auth/session";
import { sendEmail } from "./email";
import { SITE_URL } from "@/lib/env";
import { logger } from "@/lib/logger";
import { creditPoints } from "./loyalty";
import { getSettings } from "./settings";
import { logAccess } from "./audit";
import { twoFactorEnabled } from "./two-factor";

const LOCK_AFTER = 8; // falhas seguidas na conta
const LOCK_MINUTES = 15;

export type AuthResult = { ok: true; role: schema.UserRole } | { ok: false; error: string; needs2fa?: string };

export async function findUserByEmail(email: string) {
  const rows = await db.select().from(schema.users).where(sql`lower(${schema.users.email}) = ${email.toLowerCase()}`).limit(1);
  return rows[0] ?? null;
}

/** Login com limite por IP e bloqueio temporário da conta após falhas consecutivas. Mensagens genéricas evitam enumeração. */
export async function login(email: string, password: string, ip: string): Promise<AuthResult> {
  const GENERIC = "E-mail ou senha incorretos.";
  // 20 tentativas por IP a cada 15 min (ajustável só para testes automatizados)
  const ipLimit = await rateLimit(`login:ip:${ip}`, Number(process.env.LOGIN_IP_LIMIT) || 20, 15 * 60);
  const emailLimit = await rateLimit(`login:email:${email.toLowerCase()}`, 10, 15 * 60);
  if (!ipLimit.ok || !emailLimit.ok) return { ok: false, error: `Muitas tentativas. Tente novamente em ${Math.ceil(Math.max(ipLimit.retryAfter, emailLimit.retryAfter) / 60)} minuto(s).` };

  const user = await findUserByEmail(email);
  if (!user || !user.active || user.anonymizedAt) {
    await dummyVerify(password);
    return { ok: false, error: GENERIC };
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) return { ok: false, error: "Conta temporariamente bloqueada por segurança. Tente novamente mais tarde ou redefina sua senha." };

  const valid = await verifyPassword(user.passwordHash, password);
  if (!valid) {
    await logAccess("login_failed", user);
    const fails = user.failedLogins + 1;
    await db
      .update(schema.users)
      .set({ failedLogins: fails, lockedUntil: fails >= LOCK_AFTER ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null })
      .where(eq(schema.users.id, user.id));
    if (fails >= LOCK_AFTER) logger.warn("account_locked", { userId: user.id });
    return { ok: false, error: GENERIC };
  }
  await db.update(schema.users).set({ failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() }).where(eq(schema.users.id, user.id));
  await resetRateLimit(`login:email:${email.toLowerCase()}`);
  // Verificação em duas etapas: senha certa, mas a sessão só abre depois do código do aplicativo
  if (await twoFactorEnabled(user.id)) return { ok: false, error: "Digite o código do aplicativo autenticador.", needs2fa: user.id };
  await createSession(user);
  await logAccess("login", user);
  return { ok: true, role: user.role };
}

export async function register(input: { name: string; email: string; phone: string; password: string; marketingOptIn: boolean }, ip: string): Promise<AuthResult> {
  const lim = await rateLimit(`register:${ip}`, 5, 60 * 60);
  if (!lim.ok) return { ok: false, error: "Muitos cadastros a partir desta conexão. Tente mais tarde." };
  if (await findUserByEmail(input.email)) return { ok: false, error: "Já existe uma conta com este e-mail. Tente entrar ou recuperar a senha." };
  const [user] = await db
    .insert(schema.users)
    .values({ name: input.name, email: input.email, phone: input.phone, passwordHash: await hashPassword(input.password), role: "customer", marketingOptIn: input.marketingOptIn })
    .returning();
  const s = await getSettings();
  if (s.loyalty.enabled && s.loyalty.welcomeBonus > 0) await creditPoints(user!.id, s.loyalty.welcomeBonus, "Bônus de boas-vindas");
  await createSession(user!);
  await logAccess("register", user!);
  return { ok: true, role: user!.role };
}

/** Link de redefinição de senha (válido por 1 hora). A equipe pode gerar e enviar pelo WhatsApp quando não há e-mail configurado. */
export async function createPasswordResetLink(user: { id: string; role: schema.UserRole }, minutes = 60) {
  const token = randomToken(32);
  await db.insert(schema.passwordResetTokens).values({ id: sha256(token), userId: user.id, expiresAt: new Date(Date.now() + minutes * 60_000) });
  const path = ["attendant", "manager", "admin"].includes(user.role) ? "/admin/redefinir-senha" : "/conta/redefinir-senha";
  return `${SITE_URL}${path}?token=${token}`;
}

export async function requestPasswordReset(email: string, ip: string) {
  const lim = await rateLimit(`reset:${ip}`, 5, 60 * 60);
  if (!lim.ok) return;
  const user = await findUserByEmail(email);
  if (!user || !user.active || user.anonymizedAt) return; // resposta sempre igual
  const url = await createPasswordResetLink(user);
  await sendEmail(user.email, "Redefinição de senha — Vila Fratelli", `Olá, ${user.name.split(" ")[0]}!\nRecebemos um pedido para redefinir sua senha. O link vale por 1 hora.\nSe não foi você, ignore este e-mail.`, {
    url,
    label: "Redefinir senha",
  });
}

export async function resetPassword(token: string, password: string): Promise<{ ok: boolean; error?: string }> {
  const row = await db.query.passwordResetTokens.findFirst({
    where: and(eq(schema.passwordResetTokens.id, sha256(token)), isNull(schema.passwordResetTokens.usedAt), gt(schema.passwordResetTokens.expiresAt, new Date())),
  });
  if (!row) return { ok: false, error: "Link inválido ou expirado. Solicite um novo." };
  await db.update(schema.passwordResetTokens).set({ usedAt: new Date() }).where(eq(schema.passwordResetTokens.id, row.id));
  await db.update(schema.users).set({ passwordHash: await hashPassword(password), failedLogins: 0, lockedUntil: null, updatedAt: new Date() }).where(eq(schema.users.id, row.userId));
  await destroyAllSessions(row.userId); // encerra sessões antigas
  await logAccess("password_reset", { id: row.userId });
  return { ok: true };
}
