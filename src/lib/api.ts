import "server-only";
import { NextResponse } from "next/server";

export function json(data: unknown, init?: number | ResponseInit) {
  const r = typeof init === "number" ? { status: init } : init;
  return NextResponse.json(data, { ...r, headers: { "Cache-Control": "no-store", ...(r?.headers ?? {}) } });
}
export function apiError(message: string, status = 400, extra?: Record<string, unknown>) {
  return json({ ok: false, error: message, ...extra }, status);
}
export async function readJson(req: Request, maxBytes = 64 * 1024): Promise<unknown> {
  const text = await req.text();
  if (text.length > maxBytes) throw new Error("payload_too_large");
  return JSON.parse(text);
}
