import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, lt } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { IS_PROD } from "@/lib/env";
import { randomToken, sha256 } from "./crypto";
import { userAgent } from "./request";
import { pruneRateLimits } from "./rate-limit";
import { can, isStaff, type Permission } from "./permissions";

export const SESSION_COOKIE = IS_PROD ? "__Host-vf_session" : "vf_session";
const CUSTOMER_TTL = 30 * 24 * 3600; // 30 dias
const STAFF_TTL = 12 * 3600; // 12 horas

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: schema.UserRole;
  marketingOptIn: boolean;
  preferences: (typeof schema.users.$inferSelect)["preferences"];
};

export async function createSession(user: { id: string; role: schema.UserRole }) {
  const token = randomToken(32);
  const ttl = isStaff(user.role) ? STAFF_TTL : CUSTOMER_TTL;
  await db.insert(schema.sessions).values({
    id: sha256(token),
    userId: user.id,
    expiresAt: new Date(Date.now() + ttl * 1000),
    userAgent: await userAgent(),
  });
  // limpeza oportunista de sessões expiradas e contadores de tentativas antigos
  await db.delete(schema.sessions).where(lt(schema.sessions.expiresAt, new Date()));
  await pruneRateLimits();
  (await cookies()).set(SESSION_COOKIE, token, { httpOnly: true, secure: IS_PROD, sameSite: "lax", path: "/", maxAge: ttl });
}

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const rows = await db
    .select({
      id: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      phone: schema.users.phone,
      role: schema.users.role,
      active: schema.users.active,
      marketingOptIn: schema.users.marketingOptIn,
      preferences: schema.users.preferences,
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.id, sha256(token)), gt(schema.sessions.expiresAt, new Date())))
    .limit(1);
  const u = rows[0];
  if (!u || !u.active) return null;
  return { id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, marketingOptIn: u.marketingOptIn, preferences: u.preferences };
});

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(schema.sessions).where(eq(schema.sessions.id, sha256(token)));
  jar.delete(SESSION_COOKIE);
}

export async function destroyAllSessions(userId: string) {
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
}

export async function requireCustomer(next = "/conta") {
  const u = await getCurrentUser();
  if (!u) redirect(`/conta/entrar?next=${encodeURIComponent(next)}`);
  return u;
}

/** Protege páginas e ações do painel. */
export async function requireStaff(permission: Permission = "dashboard") {
  const u = await getCurrentUser();
  if (!u || !isStaff(u.role)) redirect("/admin/login");
  if (!can(u.role, permission)) redirect("/admin/sem-permissao");
  return u;
}
