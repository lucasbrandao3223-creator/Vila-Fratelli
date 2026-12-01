import Link from "next/link";
import { MapPin, Phone, Mail, Clock } from "lucide-react";
import { InstagramIcon as Instagram, FacebookIcon as Facebook } from "@/components/ui/brand-icons";
import { Logo } from "@/components/ui/logo";
import { getSettings, } from "@/lib/services/settings";
import { getHours } from "@/lib/services/store";
import { getCatalog } from "@/lib/services/catalog";
import { storeAddressLine } from "@/lib/settings-schema";
import { formatPhone } from "@/lib/utils";
import { WEEKDAYS_SHORT } from "@/lib/time";
import { CookiePreferencesButton } from "./analytics";
import { LEGAL_PAGES } from "@/app/(site)/legal";

export function groupHours(hours: { dayOfWeek: number; opensAt: string; closesAt: string }[]) {
  const byDay = new Map<number, string>();
  for (const h of hours) byDay.set(h.dayOfWeek, [byDay.get(h.dayOfWeek), `${h.opensAt}–${h.closesAt}`].filter(Boolean).join(", "));
  const order = [1, 2, 3, 4, 5, 6, 0];
  const groups: { days: number[]; text: string }[] = [];
  for (const d of order) {
    const text = byDay.get(d) ?? "Fechado";
    const last = groups[groups.length - 1];
    if (last && last.text === text) last.days.push(d);
    else groups.push({ days: [d], text });
  }
  return groups.map((g) => ({ label: g.days.length > 1 ? `${WEEKDAYS_SHORT[g.days[0]!]} a ${WEEKDAYS_SHORT[g.days[g.days.length - 1]!]}` : WEEKDAYS_SHORT[g.days[0]!]!, text: g.text }));
}

export async function SiteFooter() {
  const [s, hours, catalog] = await Promise.all([getSettings(), getHours(), getCatalog()]);
  const address = storeAddressLine(s);
  const year = new Date().getFullYear();
  return (
    <footer className="mt-24 bg-ink-900 text-cream-200">
      <div className="h-1.5 bg-[repeating-linear-gradient(90deg,var(--color-rosso-500)_0_24px,var(--color-paper)_24px_48px)] opacity-90" aria-hidden />
      <div className="container-page grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div>
          <Logo light logoUrl={s.store.logoUrl || undefined} />
          <p className="mt-5 max-w-xs text-sm leading-relaxed text-cream-300/80">{s.store.description || s.store.slogan}</p>
          <div className="mt-6 flex gap-2">
            {s.contact.instagram && (
              <a href={s.contact.instagram.startsWith("http") ? s.contact.instagram : `https://instagram.com/${s.contact.instagram.replace("@", "")}`} target="_blank" rel="noopener noreferrer" className="grid size-10 place-items-center rounded-full bg-white/10 transition-colors hover:bg-rosso-500" aria-label="Instagram">
                <Instagram className="size-5" />
              </a>
            )}
            {s.contact.facebook && (
              <a href={s.contact.facebook} target="_blank" rel="noopener noreferrer" className="grid size-10 place-items-center rounded-full bg-white/10 transition-colors hover:bg-rosso-500" aria-label="Facebook">
                <Facebook className="size-5" />
              </a>
            )}
          </div>
        </div>
        <div>
          <h2 className="font-display text-lg text-white">Navegue</h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            {[
              ["/cardapio", "Cardápio"],
              ...(catalog.activePromotions.length ? [["/promocoes", "Promoções"]] : []),
              ["/sobre", "Sobre nós"],
              ["/avaliacoes", "Avaliações"],
              ["/contato", "Contato"],
              ["/entrega", "Áreas de entrega"],
              ["/acompanhar", "Acompanhar pedido"],
              ["/conta", "Minha conta"],
            ].map(([href, label]) => (
              <li key={href}>
                <Link href={href!} className="text-cream-300/80 transition-colors hover:text-white">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="font-display text-lg text-white">Horários</h2>
          {hours.length ? (
            <ul className="mt-4 space-y-2 text-sm text-cream-300/80">
              {groupHours(hours).map((g) => (
                <li key={g.label} className="flex gap-2">
                  <Clock className="mt-0.5 size-4 shrink-0 text-rosso-400" />
                  <span>
                    <span className="font-semibold text-cream-100">{g.label}:</span> {g.text}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-cream-300/70">Horários em breve.</p>
          )}
        </div>
        <div>
          <h2 className="font-display text-lg text-white">Contato</h2>
          <ul className="mt-4 space-y-3 text-sm text-cream-300/80">
            {address && (
              <li className="flex gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0 text-rosso-400" />
                {s.address.mapsUrl ? (
                  <a href={s.address.mapsUrl} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                    {address}
                  </a>
                ) : (
                  address
                )}
              </li>
            )}
            {s.contact.phone && (
              <li className="flex gap-2">
                <Phone className="mt-0.5 size-4 shrink-0 text-rosso-400" />
                <a href={`tel:+55${s.contact.phone.replace(/\D/g, "")}`} className="hover:text-white">
                  {formatPhone(s.contact.phone)}
                </a>
              </li>
            )}
            {s.contact.email && (
              <li className="flex gap-2">
                <Mail className="mt-0.5 size-4 shrink-0 text-rosso-400" />
                <a href={`mailto:${s.contact.email}`} className="break-all hover:text-white">
                  {s.contact.email}
                </a>
              </li>
            )}
            {!address && !s.contact.phone && !s.contact.email && <li className="text-cream-300/70">Informações de contato em breve.</li>}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page space-y-4 py-6 text-xs text-cream-300/70">
          <nav aria-label="Políticas" className="flex flex-wrap gap-x-5 gap-y-2">
            {LEGAL_PAGES.map((p) => (
              <Link key={p.href} href={p.href} className="hover:text-white">
                {p.label}
              </Link>
            ))}
            {(s.analytics.ga4Id || s.analytics.gtmId || s.analytics.metaPixelId) && <CookiePreferencesButton className="hover:text-white" />}
          </nav>
          {s.legal.sellsAlcohol && <p className="font-semibold text-cream-200">Venda de bebidas alcoólicas proibida para menores de 18 anos. Se beber, não dirija.</p>}
          {/* Identificação do fornecedor exigida no comércio eletrônico (Decreto 7.962/2013, art. 2º) */}
          <p>
            © {year} {s.legal.companyName || s.store.name}
            {s.legal.cnpj ? ` · CNPJ ${s.legal.cnpj}` : ""}
            {address ? ` · ${address}` : ""}
            {s.contact.email ? ` · ${s.contact.email}` : ""}. Imagens meramente ilustrativas. Preços e condições válidos para pedidos feitos neste site.
          </p>
        </div>
      </div>
    </footer>
  );
}
