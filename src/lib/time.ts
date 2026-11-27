/**
 * Utilitários de data/hora no fuso da loja (padrão America/Sao_Paulo).
 * Todas as datas são armazenadas em UTC; aqui fazemos a conversão.
 */
export const DEFAULT_TZ = "America/Sao_Paulo";

export type ZonedParts = { year: number; month: number; day: number; hour: number; minute: number; dayOfWeek: number };

export function zonedParts(date: Date, tz = DEFAULT_TZ): ZonedParts {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  });
  const p = Object.fromEntries(f.formatToParts(date).map((x) => [x.type, x.value]));
  const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday!);
  return { year: +p.year!, month: +p.month!, day: +p.day!, hour: +p.hour!, minute: +p.minute!, dayOfWeek: dow };
}

/** Converte data/hora local do fuso informado para um Date (UTC). */
export function zonedToUtc(year: number, month: number, day: number, hour: number, minute: number, tz = DEFAULT_TZ): Date {
  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute));
  const p = zonedParts(guess, tz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  const offset = asUtc - guess.getTime();
  return new Date(guess.getTime() - offset);
}

export function hhmmToMinutes(s: string) {
  const [h, m] = s.split(":").map(Number);
  return h! * 60 + m!;
}

export const WEEKDAYS = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
export const WEEKDAYS_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function formatDateTime(d: Date | string, tz = DEFAULT_TZ) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: tz, dateStyle: "short", timeStyle: "short" }).format(new Date(d));
}
export function formatDate(d: Date | string, tz = DEFAULT_TZ) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: tz, dateStyle: "long" }).format(new Date(d));
}
export function formatTime(d: Date | string, tz = DEFAULT_TZ) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: tz, timeStyle: "short" }).format(new Date(d));
}
export function formatSlotLabel(d: Date, tz = DEFAULT_TZ) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: tz, weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(d);
}
