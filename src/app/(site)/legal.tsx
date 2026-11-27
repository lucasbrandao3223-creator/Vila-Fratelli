import type { Settings } from "@/lib/settings-schema";

/** Valor configurado ou marcador identificado para o administrador preencher. */
export function L({ v, label }: { v: string; label: string }) {
  return v ? <>{v}</> : <mark className="rounded bg-[#fbf0dc] px-1 text-[#8a5a12]">[{label} — configurar no painel]</mark>;
}
export function companyOf(s: Settings) {
  return { name: s.legal.companyName, cnpj: s.legal.cnpj, email: s.legal.privacyEmail || s.contact.email };
}
