import "server-only";
import { headers } from "next/headers";
import { SITE_URL } from "@/lib/env";

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local").slice(0, 64);
}
export async function userAgent() {
  return ((await headers()).get("user-agent") ?? "").slice(0, 300);
}

/** Proteção CSRF para Route Handlers: a origem precisa ser o próprio site. (Server Actions já fazem essa checagem.) */
export function isSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") === "same-origin";
  try {
    const o = new URL(origin);
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    return o.host === host || o.origin === new URL(SITE_URL).origin;
  } catch {
    return false;
  }
}
