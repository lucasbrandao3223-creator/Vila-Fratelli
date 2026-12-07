export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export function formatMoney(cents: number) {
  return brl.format(cents / 100);
}

/** "12,50" | "12.50" | "R$ 1.234,56" → centavos. Retorna null se inválido. */
export function parseMoney(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined || input === "") return null;
  if (typeof input === "number") return Number.isFinite(input) ? Math.round(input * 100) : null;
  let s = input.replace(/[R$\s]/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

export function centsToInput(cents: number | null | undefined) {
  if (cents === null || cents === undefined) return "";
  return (cents / 100).toFixed(2).replace(".", ",");
}

export function onlyDigits(s: string | null | undefined) {
  return (s ?? "").replace(/\D/g, "");
}

/** Telefone brasileiro com DDD: 10 ou 11 dígitos (aceita +55 na frente). */
export function normalizePhone(s: string | null | undefined): string | null {
  let d = onlyDigits(s);
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
  if (d.length < 10 || d.length > 11) return null;
  return d;
}

export function formatPhone(d: string | null | undefined) {
  const s = onlyDigits(d);
  if (s.length === 11) return `(${s.slice(0, 2)}) ${s.slice(2, 7)}-${s.slice(7)}`;
  if (s.length === 10) return `(${s.slice(0, 2)}) ${s.slice(2, 6)}-${s.slice(6)}`;
  return s;
}

export function maskPhone(d: string | null | undefined) {
  const s = onlyDigits(d);
  if (s.length < 8) return "••••";
  return `(${s.slice(0, 2)}) •••••-${s.slice(-4)}`;
}

export function formatCep(d: string | null | undefined) {
  const s = onlyDigits(d);
  return s.length === 8 ? `${s.slice(0, 5)}-${s.slice(5)}` : s;
}

export function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function normalizeText(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/**
 * Texto para busca: além de acentos, ignora as grafias diferentes que o cliente digita
 * ("mussarela", "muçarela", "muzzarela", "mozarela"; "calabreza"; "file"/"filet").
 */
export function searchText(s: string) {
  return s
    .toLowerCase()
    .replace(/ç/g, "s")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/z/g, "s")
    .replace(/c(?=[ei])/g, "s")
    .replace(/([a-z])\1+/g, "$1")
    .replace(/\bmos/g, "mus")
    .replace(/\bmucar/g, "musar")
    .replace(/\bfilet\b/g, "file")
    .trim();
}

export function pluralize(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export function whatsappLink(phoneDigits: string, text?: string) {
  const d = onlyDigits(phoneDigits);
  const full = d.startsWith("55") ? d : `55${d}`;
  return `https://wa.me/${full}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
