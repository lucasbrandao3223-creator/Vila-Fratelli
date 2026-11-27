import "server-only";
import { createHash, randomBytes, createHmac, timingSafeEqual } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";

export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString("base64url");
}
export function sha256(s: string) {
  return createHash("sha256").update(s).digest("hex");
}
export function hmac(data: string) {
  const secret = process.env.APP_SECRET;
  if (!secret || secret.length < 16) throw new Error("APP_SECRET ausente ou muito curto.");
  return createHmac("sha256", secret).update(data).digest("base64url");
}
export function safeEqual(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

// Argon2id com parâmetros recomendados pela OWASP
const ARGON = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;
export function hashPassword(pw: string) {
  return hash(pw, ARGON);
}
export async function verifyPassword(hashStr: string, pw: string) {
  try {
    return await verify(hashStr, pw);
  } catch {
    return false;
  }
}
/** Hash fixo para igualar o tempo de resposta quando o e-mail não existe (evita enumeração). */
let dummy: string | null = null;
export async function dummyVerify(pw: string) {
  dummy ??= await hashPassword("dummy-password-for-timing");
  await verifyPassword(dummy, pw);
}
