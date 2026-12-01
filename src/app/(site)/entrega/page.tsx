import type { Metadata } from "next";
import { Bike, Clock, MapPin, Store } from "lucide-react";
import { getSettings } from "@/lib/services/settings";
import { getActiveNeighborhoods, getHours, getStoreStatus } from "@/lib/services/store";
import { storeAddressLine } from "@/lib/settings-schema";
import { groupHours } from "@/components/site/footer";
import { StoreStatusPill } from "@/components/site/store-status";
import { LinkButton } from "@/components/ui/button";
import { formatMoney } from "@/lib/utils";
import { DeliveryLookup } from "./consulta";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings().catch(() => null);
  const city = s?.address.city;
  const title = city ? `Pizza delivery em ${city} — bairros e taxas` : "Áreas de entrega e taxas";
  return {
    title,
    description: `Veja os bairros atendidos${city ? ` em ${city}` : ""}, a taxa de entrega e o prazo de cada um. Peça pizza online na ${s?.store.name ?? "pizzaria"}.`,
    alternates: { canonical: "/entrega" },
  };
}

export default async function DeliveryAreasPage() {
  const [s, hoods, hours, status] = await Promise.all([getSettings(), getActiveNeighborhoods(), getHours(), getStoreStatus()]);
  const city = s.address.city;
  const address = storeAddressLine(s);
  const list = [...hoods].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const eta = (n: (typeof hoods)[number]) => (n.etaMinMinutes && n.etaMaxMinutes ? `${n.etaMinMinutes}–${n.etaMaxMinutes} min` : null);

  return (
    <div className="container-page pt-8 pb-10 md:pt-12">
      <p className="eyebrow">Delivery</p>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl font-semibold text-ink-900 sm:text-5xl">{city ? `Pizza delivery em ${city}` : "Áreas de entrega"}</h1>
        <StoreStatusPill open={status.open} hoursConfigured={status.hoursConfigured} />
      </div>
      <p className="mt-4 max-w-2xl text-lg text-ink-600">
        {s.store.name}: pizzas, porções, lanches e bebidas entregues na sua casa. Peça pelo site e acompanhe cada etapa do pedido em tempo real.
      </p>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-6">
          {list.length > 0 && <DeliveryLookup neighborhoods={list.map((n) => ({ id: n.id, name: n.name, feeCents: n.feeCents, eta: eta(n) }))} whatsapp={s.contact.whatsapp} pickupEnabled={s.ordering.pickupEnabled} />}
          <div className="space-y-3 rounded-3xl bg-cream-100 p-5 text-sm text-ink-700 sm:p-6">
            {address && (
              <p className="flex gap-2">
                <MapPin className="size-5 shrink-0 text-rosso-500" /> {address}
              </p>
            )}
            {hours.length > 0 && (
              <div className="flex gap-2">
                <Clock className="size-5 shrink-0 text-rosso-500" />
                <ul>
                  {groupHours(hours).map((h) => (
                    <li key={h.label}>
                      <strong>{h.label}:</strong> {h.text}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {s.ordering.pickupEnabled && (
              <p className="flex gap-2">
                <Store className="size-5 shrink-0 text-rosso-500" /> Também é possível retirar no balcão, sem taxa.
              </p>
            )}
          </div>
          <LinkButton href="/cardapio" size="lg" className="w-full sm:w-auto">
            Ver cardápio e pedir
          </LinkButton>
        </div>

        <section aria-labelledby="bairros-titulo">
          <h2 id="bairros-titulo" className="flex items-center gap-2 font-display text-2xl font-semibold text-ink-900">
            <Bike className="size-6 text-rosso-500" /> Bairros atendidos{city ? ` em ${city}` : ""}
          </h2>
          {list.length ? (
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {list.map((n) => (
                <li key={n.id} className="flex items-center justify-between gap-3 rounded-2xl border border-ink-200/70 bg-paper px-4 py-3 text-sm">
                  <span className="font-medium text-ink-800">{n.name}</span>
                  <span className="text-right">
                    <span className="block font-semibold text-ink-900 tabular-nums">{n.feeCents ? formatMoney(n.feeCents) : "Grátis"}</span>
                    {eta(n) && <span className="block text-xs text-ink-500">{eta(n)}</span>}
                    {n.minOrderCents > 0 && <span className="block text-xs text-ink-500">mín. {formatMoney(n.minOrderCents)}</span>}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 rounded-2xl bg-cream-100 p-4 text-ink-700">A lista de bairros atendidos será publicada em breve. Enquanto isso, fale com a pizzaria pelo WhatsApp.</p>
          )}
        </section>
      </div>
    </div>
  );
}
