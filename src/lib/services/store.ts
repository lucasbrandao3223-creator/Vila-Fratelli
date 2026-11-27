import "server-only";
import { cache } from "react";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getSettings } from "./settings";
import { isWithinHours, scheduleSlots, type HoursRow } from "@/lib/hours";

export const getHours = cache(async (): Promise<HoursRow[]> => {
  const rows = await db.select().from(schema.businessHours).orderBy(asc(schema.businessHours.dayOfWeek), asc(schema.businessHours.opensAt));
  return rows.map((r) => ({ dayOfWeek: r.dayOfWeek, opensAt: r.opensAt, closesAt: r.closesAt }));
});

export const getActiveNeighborhoods = cache(async () => {
  return db.select().from(schema.neighborhoods).where(eq(schema.neighborhoods.active, true)).orderBy(asc(schema.neighborhoods.name));
});

export type StoreStatus = {
  open: boolean;
  acceptingOrders: boolean;
  reason: string | null;
  canSchedule: boolean;
  slots: string[];
  hoursConfigured: boolean;
};

/** Situação atual da loja: aberta agora? aceita agendamento? */
export const getStoreStatus = cache(async (): Promise<StoreStatus> => {
  const [s, hours] = await Promise.all([getSettings(), getHours()]);
  const now = new Date();
  const withinHours = isWithinHours(hours, now, s.timezone);
  const open = s.ordering.acceptingOrders && withinHours;
  const slots =
    s.ordering.schedulingEnabled && s.ordering.acceptingOrders
      ? scheduleSlots({
          hours,
          now,
          leadMinutes: s.ordering.schedulingLeadMinutes,
          slotMinutes: s.ordering.slotMinutes,
          maxDays: s.ordering.schedulingMaxDays,
          tz: s.timezone,
          limit: 120,
        }).map((d) => d.toISOString())
      : [];
  let reason: string | null = null;
  if (!s.ordering.acceptingOrders) reason = s.ordering.closedMessage || "No momento não estamos recebendo pedidos.";
  else if (!withinHours) reason = s.ordering.closedMessage || "Estamos fechados agora. Confira nossos horários de funcionamento.";
  return { open, acceptingOrders: s.ordering.acceptingOrders, reason, canSchedule: slots.length > 0, slots, hoursConfigured: hours.length > 0 };
});
