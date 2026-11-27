import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { parseSettings, settingsSchema, type Settings } from "@/lib/settings-schema";

/** Lê as configurações (memoizado por requisição). */
export const getSettings = cache(async (): Promise<Settings> => {
  const row = await db.query.settings.findFirst({ where: eq(schema.settings.id, 1) });
  return parseSettings(row?.data);
});

export async function saveSettings(patch: Partial<Settings>) {
  const current = await getSettings();
  const merged: Record<string, unknown> = { ...current };
  for (const [k, v] of Object.entries(patch)) {
    merged[k] = v && typeof v === "object" && !Array.isArray(v) ? { ...(current as unknown as Record<string, Record<string, unknown>>)[k], ...v } : v;
  }
  const data = settingsSchema.parse(merged);
  await db
    .insert(schema.settings)
    .values({ id: 1, data })
    .onConflictDoUpdate({ target: schema.settings.id, set: { data, updatedAt: new Date() } });
  return data;
}

export function onlinePaymentAvailable(s: Settings) {
  return s.payments.onlineEnabled && !!process.env.MERCADOPAGO_ACCESS_TOKEN;
}
