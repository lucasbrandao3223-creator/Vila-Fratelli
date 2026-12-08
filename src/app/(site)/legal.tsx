import Link from "next/link";
import type { ReactNode } from "react";
import type { Settings } from "@/lib/settings-schema";
import { storeAddressLine, siteWhatsapp } from "@/lib/settings-schema";
import { formatPhone } from "@/lib/utils";

/** Data da versão atual dos textos legais. Atualize ao mudar o conteúdo das políticas. */
export const POLICIES_UPDATED_AT = "1º de dezembro de 2026";

/** Valor configurado ou marcador identificado para o administrador preencher. */
export function L({ v, label }: { v: string; label: string }) {
  return v ? <>{v}</> : <mark className="rounded bg-[#fbf0dc] px-1 text-[#8a5a12]">[{label} — configurar no painel]</mark>;
}
export function companyOf(s: Settings) {
  return {
    name: s.legal.companyName,
    cnpj: s.legal.cnpj,
    email: s.legal.privacyEmail || s.contact.email,
    contactEmail: s.contact.email,
    phone: siteWhatsapp(s) || s.contact.phone ? formatPhone(siteWhatsapp(s) || s.contact.phone) : "",
    address: storeAddressLine(s),
  };
}

export const LEGAL_PAGES = [
  { href: "/termos", label: "Termos de uso" },
  { href: "/privacidade", label: "Política de privacidade" },
  { href: "/cookies", label: "Política de cookies" },
  { href: "/reembolso", label: "Trocas, cancelamentos e reembolsos" },
  { href: "/acessibilidade", label: "Acessibilidade" },
] as const;

/** Moldura comum das páginas legais: título, data de atualização, identificação da empresa e links. */
export function LegalPage({ eyebrow, title, current, s, children }: { eyebrow: string; title: string; current: string; s: Settings; children: ReactNode }) {
  const c = companyOf(s);
  return (
    <article className="container-page max-w-3xl pt-8 pb-10 md:pt-12">
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="mt-3 text-4xl font-semibold text-ink-900">{title}</h1>
      <p className="mt-3 text-sm text-ink-500">Última atualização: {POLICIES_UPDATED_AT}</p>
      <div className="prose-vf mt-8">{children}</div>
      <aside className="mt-10 rounded-3xl border border-ink-200/70 bg-cream-50 p-5 text-sm text-ink-700" aria-label="Dados da empresa">
        <p className="font-semibold text-ink-900">Quem somos</p>
        <p className="mt-1">
          {s.store.name} · <L v={c.name} label="Razão social" /> · CNPJ <L v={c.cnpj} label="CNPJ" />
        </p>
        <p>
          Endereço: <L v={c.address} label="Endereço" />
        </p>
        <p>
          Atendimento: <L v={[c.phone, c.contactEmail].filter(Boolean).join(" · ")} label="Telefone ou e-mail" />
        </p>
        <nav className="mt-4 flex flex-wrap gap-x-4 gap-y-1" aria-label="Outras políticas">
          {LEGAL_PAGES.filter((p) => p.href !== current).map((p) => (
            <Link key={p.href} href={p.href} className="font-semibold text-rosso-600 underline-offset-4 hover:underline">
              {p.label}
            </Link>
          ))}
        </nav>
      </aside>
    </article>
  );
}
