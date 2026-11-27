import { hhmmToMinutes, zonedParts, zonedToUtc, DEFAULT_TZ } from "./time";

export type HoursRow = { dayOfWeek: number; opensAt: string; closesAt: string };

/** Intervalos de funcionamento (em minutos desde o início do dia `dow`). Fechamento <= abertura cruza a meia-noite. */
function intervalsFor(hours: HoursRow[], dow: number) {
  return hours
    .filter((h) => h.dayOfWeek === dow)
    .map((h) => {
      const o = hhmmToMinutes(h.opensAt);
      let c = hhmmToMinutes(h.closesAt);
      if (c <= o) c += 24 * 60;
      return [o, c] as const;
    });
}

/** Retorna true se `date` está dentro de algum intervalo de funcionamento. */
export function isWithinHours(hours: HoursRow[], date: Date, tz = DEFAULT_TZ): boolean {
  if (hours.length === 0) return true; // sem horários cadastrados: controlado apenas pelo botão aberto/fechado
  const p = zonedParts(date, tz);
  const minutes = p.hour * 60 + p.minute;
  for (const [o, c] of intervalsFor(hours, p.dayOfWeek)) if (minutes >= o && minutes < c) return true;
  const prev = (p.dayOfWeek + 6) % 7;
  for (const [o, c] of intervalsFor(hours, prev)) if (c > 24 * 60 && minutes + 24 * 60 >= o && minutes + 24 * 60 < c) return true;
  return false;
}

/** Gera horários disponíveis para agendamento. */
export function scheduleSlots(opts: {
  hours: HoursRow[];
  now: Date;
  leadMinutes: number;
  slotMinutes: number;
  maxDays: number;
  tz?: string;
  limit?: number;
}): Date[] {
  const { hours, now, leadMinutes, slotMinutes, maxDays, tz = DEFAULT_TZ, limit = 200 } = opts;
  if (hours.length === 0 || slotMinutes <= 0) return [];
  const earliest = now.getTime() + leadMinutes * 60_000;
  const out: Date[] = [];
  const today = zonedParts(now, tz);
  for (let d = 0; d <= maxDays && out.length < limit; d++) {
    const base = zonedToUtc(today.year, today.month, today.day, 12, 0, tz);
    const dayDate = new Date(base.getTime() + d * 86_400_000);
    const p = zonedParts(dayDate, tz);
    for (const [o, c] of intervalsFor(hours, p.dayOfWeek)) {
      // primeiro horário só após a abertura + tempo de preparo mínimo de um slot
      for (let m = o + slotMinutes; m <= c; m += slotMinutes) {
        const t = zonedToUtc(p.year, p.month, p.day, 0, 0, tz).getTime() + m * 60_000;
        if (t >= earliest) out.push(new Date(t));
        if (out.length >= limit) break;
      }
    }
  }
  return out.sort((a, b) => a.getTime() - b.getTime());
}

export function isValidSlot(slot: Date, slots: Date[]) {
  return slots.some((s) => Math.abs(s.getTime() - slot.getTime()) < 60_000);
}
