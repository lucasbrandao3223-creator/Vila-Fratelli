import type { Metadata } from "next";
import { Mail, MapPin, MessageCircle, Phone, Clock, Bike } from "lucide-react";
import { getSettings } from "@/lib/services/settings";
import { getActiveNeighborhoods, getHours, getStoreStatus } from "@/lib/services/store";
import { storeAddressLine, siteWhatsapp } from "@/lib/settings-schema";
import { groupHours } from "@/components/site/footer";
import { StoreStatusPill } from "@/components/site/store-status";
import { InstagramIcon } from "@/components/ui/brand-icons";
import { buttonClass } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { formatMoney, formatPhone, whatsappLink } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings().catch(() => null);
  const city = s?.address.city;
  return { title: city ? `Contato e endereço — ${city}` : "Contato", description: `Telefone, WhatsApp, endereço, horários e áreas de entrega da ${s?.store.name ?? "Vila Fratelli Pizzaria"}${city ? ` em ${city}` : ""}.`, alternates: { canonical: "/contato" } };
}

export default async function ContactPage() {
  const [s, hours, neighborhoods, status] = await Promise.all([getSettings(), getHours(), getActiveNeighborhoods(), getStoreStatus()]);
  const address = storeAddressLine(s);
  const channels = [
    siteWhatsapp(s) && { icon: MessageCircle, title: "WhatsApp", value: formatPhone(siteWhatsapp(s)), href: whatsappLink(siteWhatsapp(s), "Olá! Vim pelo site."), external: true },
    s.contact.phone && { icon: Phone, title: "Telefone", value: formatPhone(s.contact.phone), href: `tel:+55${s.contact.phone.replace(/\D/g, "")}` },
    s.contact.email && { icon: Mail, title: "E-mail", value: s.contact.email, href: `mailto:${s.contact.email}` },
    s.contact.instagram && { icon: InstagramIcon, title: "Instagram", value: s.contact.instagram.startsWith("http") ? "Perfil no Instagram" : `@${s.contact.instagram.replace("@", "")}`, href: s.contact.instagram.startsWith("http") ? s.contact.instagram : `https://instagram.com/${s.contact.instagram.replace("@", "")}`, external: true },
  ].filter(Boolean) as { icon: React.ComponentType<{ className?: string }>; title: string; value: string; href: string; external?: boolean }[];

  return (
    <div className="container-page pt-8 pb-10 md:pt-12">
      <p className="eyebrow">Contato</p>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl font-semibold text-ink-900 sm:text-5xl">Fale com a gente</h1>
        <StoreStatusPill open={status.open} hoursConfigured={status.hoursConfigured} />
      </div>

      {channels.length === 0 && !address ? (
        <Alert className="mt-8">Os canais de contato serão publicados em breve.</Alert>
      ) : (
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {channels.map((c) => (
            <a key={c.title} href={c.href} target={c.external ? "_blank" : undefined} rel={c.external ? "noopener noreferrer" : undefined} className="group rounded-3xl border border-ink-200/70 bg-paper p-6 shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-lift">
              <span className="grid size-12 place-items-center rounded-2xl bg-rosso-50 text-rosso-500">
                <c.icon className="size-6" />
              </span>
              <p className="mt-4 text-sm text-ink-500">{c.title}</p>
              <p className="font-semibold break-words text-ink-900 group-hover:text-rosso-600">{c.value}</p>
            </a>
          ))}
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <section className="rounded-3xl border border-ink-200/70 bg-paper p-6 shadow-soft">
          <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-ink-900">
            <MapPin className="size-5 text-rosso-500" /> Endereço
          </h2>
          {address ? (
            <>
              <p className="mt-3 text-ink-700">{address}</p>
              {s.address.mapsUrl && (
                <a href={s.address.mapsUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "sm", "mt-4")}>
                  Abrir no mapa
                </a>
              )}
            </>
          ) : (
            <p className="mt-3 text-ink-500">Endereço em breve.</p>
          )}
        </section>
        <section className="rounded-3xl border border-ink-200/70 bg-paper p-6 shadow-soft">
          <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-ink-900">
            <Clock className="size-5 text-rosso-500" /> Horários
          </h2>
          {hours.length ? (
            <ul className="mt-3 space-y-1.5 text-sm text-ink-700">
              {groupHours(hours).map((g) => (
                <li key={g.label} className="flex justify-between gap-4">
                  <span className="font-semibold">{g.label}</span>
                  <span>{g.text}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-ink-500">Horários em breve.</p>
          )}
        </section>
        <section className="rounded-3xl border border-ink-200/70 bg-paper p-6 shadow-soft">
          <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-ink-900">
            <Bike className="size-5 text-rosso-500" /> Áreas de entrega
          </h2>
          {s.ordering.deliveryEnabled && neighborhoods.length ? (
            <ul className="mt-3 max-h-72 space-y-1.5 overflow-y-auto pr-1 text-sm text-ink-700">
              {neighborhoods.map((n) => (
                <li key={n.id} className="flex justify-between gap-4">
                  <span>{n.name}</span>
                  <span className="tabular-nums">{n.feeCents ? formatMoney(n.feeCents) : "Grátis"}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-ink-500">{s.ordering.deliveryEnabled ? `Entregamos ${s.address.city ? `em ${s.address.city}` : "na região"}: informe o seu bairro na finalização do pedido.` : "No momento trabalhamos apenas com retirada."}</p>
          )}
          {s.ordering.pickupEnabled && <p className="mt-4 text-sm text-ink-500">Também é possível retirar no local.</p>}
        </section>
      </div>
    </div>
  );
}
