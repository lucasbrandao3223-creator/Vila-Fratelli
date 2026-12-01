import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "drizzle-orm";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import { sha256 } from "@/lib/auth/crypto";
import { generateTotpSecret, otpauthUrl, verifyTotp } from "@/lib/auth/totp";
import { appSecret, ensureRuntimeTables } from "./runtime-tables";

/** Verificação em duas etapas (senha + código do aplicativo autenticador) para a equipe. */

type Row = { user_id: string; secret: string; enabled: boolean; recovery: string[] };

async function row(userId: string): Promise<Row | null> {
  await ensureRuntimeTables();
  const { rows } = await db.execute<Row>(sql`select user_id, secret, enabled, recovery from user_totp where user_id = ${userId}`);
  return rows[0] ?? null;
}

export async function twoFactorEnabled(userId: string) {
  try {
    return !!(await row(userId))?.enabled;
  } catch {
    return false;
  }
}

export async function usersWithTwoFactor() {
  try {
    await ensureRuntimeTables();
    const { rows } = await db.execute<{ user_id: string }>(sql`select user_id from user_totp where enabled`);
    return new Set(rows.map((r) => r.user_id));
  } catch {
    return new Set<string>();
  }
}

/** Começa a ativação: gera o segredo (ainda desligado) e o QR Code para o aplicativo. */
export async function startTwoFactorSetup(userId: string, account: string) {
  const current = await row(userId);
  if (current?.enabled) throw new Error("Já está ativa.");
  const secret = current?.secret ?? generateTotpSecret();
  if (!current) await db.execute(sql`insert into user_totp (user_id, secret, enabled) values (${userId}, ${secret}, false)`);
  const url = otpauthUrl(secret, account);
  return { secret, qr: await QRCode.toDataURL(url, { margin: 1, width: 220 }) };
}

/** Confirma com um código do aplicativo, liga a verificação e devolve os códigos de recuperação (mostrados uma vez). */
export async function confirmTwoFactor(userId: string, code: string) {
  const r = await row(userId);
  if (!r || r.enabled) return null;
  if (!verifyTotp(r.secret, code)) return null;
  const recovery = Array.from({ length: 8 }, () => randomBytes(5).toString("hex").toUpperCase().replace(/(.{5})/, "$1-"));
  await db.execute(sql`update user_totp set enabled = true, recovery = ${JSON.stringify(recovery.map((c) => sha256(c)))}::jsonb where user_id = ${userId}`);
  return recovery;
}

export async function disableTwoFactor(userId: string) {
  await ensureRuntimeTables();
  await db.execute(sql`delete from user_totp where user_id = ${userId}`);
}

/** Código do aplicativo ou um código de recuperação (que deixa de valer depois de usado). */
export async function verifyTwoFactor(userId: string, code: string) {
  const r = await row(userId);
  if (!r?.enabled) return false;
  if (verifyTotp(r.secret, code)) return true;
  const h = sha256(code.trim().toUpperCase());
  if (r.recovery.includes(h)) {
    await db.execute(sql`update user_totp set recovery = ${JSON.stringify(r.recovery.filter((x) => x !== h))}::jsonb where user_id = ${userId}`);
    return true;
  }
  return false;
}

// ───────── "Senha conferida, falta o código": passe de 5 minutos no cookie ─────────
async function ticketKey() {
  return appSecret("2fa_ticket");
}
export async function makeTicket(userId: string) {
  const exp = Date.now() + 5 * 60_000;
  const payload = `${userId}.${exp}`;
  return `${payload}.${createHmac("sha256", await ticketKey()).update(payload).digest("base64url")}`;
}
export async function readTicket(ticket: string | undefined) {
  if (!ticket) return null;
  const [userId, exp, sig] = ticket.split(".");
  if (!userId || !exp || !sig || Number(exp) < Date.now()) return null;
  const expected = createHmac("sha256", await ticketKey()).update(`${userId}.${exp}`).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b) ? userId : null;
}
