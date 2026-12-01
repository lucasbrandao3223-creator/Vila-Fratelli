import type { Settings } from "./settings-schema";
import type { HoursRow } from "./hours";
import { SITE_URL } from "./env";

const DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Dados estruturados schema.org/Restaurant — só inclui o que foi configurado (nada inventado). */
export function restaurantJsonLd(s: Settings, hours: HoursRow[], reviews?: { count: number; average: number }, extra: { neighborhoods?: string[]; priceRange?: string } = {}) {
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    "@id": `${SITE_URL}/#restaurant`,
    name: s.store.name,
    url: SITE_URL,
    image: `${SITE_URL}/images/og-default.jpg`,
    servesCuisine: ["Pizza", "Italiana"],
    hasMenu: `${SITE_URL}/cardapio`,
    acceptsReservations: false,
  };
  if (s.store.description) data.description = s.store.description;
  if (s.contact.phone) data.telephone = `+55${s.contact.phone.replace(/\D/g, "")}`;
  if (s.contact.email) data.email = s.contact.email;
  if (s.address.street && s.address.city)
    data.address = {
      "@type": "PostalAddress",
      streetAddress: `${s.address.street}${s.address.number ? `, ${s.address.number}` : ""}`,
      addressLocality: s.address.city,
      addressRegion: s.address.state || undefined,
      postalCode: s.address.cep || undefined,
      addressCountry: "BR",
    };
  // localização exata (do link do mapa cadastrado, quando tiver coordenadas)
  const geo = s.address.mapsUrl.match(/(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/);
  if (geo) data.geo = { "@type": "GeoCoordinates", latitude: Number(geo[1]), longitude: Number(geo[2]) };
  if (s.address.mapsUrl) data.hasMap = s.address.mapsUrl;
  if (!data.telephone && s.contact.whatsapp) data.telephone = `+55${s.contact.whatsapp.replace(/\D/g, "")}`;
  if (s.address.city) data.areaServed = (extra.neighborhoods?.length ? extra.neighborhoods.map((n) => ({ "@type": "Place", name: `${n}, ${s.address.city}` })) : [{ "@type": "City", name: s.address.city }]);
  if (extra.priceRange) data.priceRange = extra.priceRange;
  data.currenciesAccepted = "BRL";
  const pay = [s.payments.cashEnabled && "Dinheiro", s.payments.cardOnDeliveryEnabled && "Cartão de crédito e débito", (s.payments.pixEnabled || s.payments.pixOnDeliveryEnabled) && "Pix"].filter(Boolean);
  if (pay.length) data.paymentAccepted = pay.join(", ");
  data.logo = `${SITE_URL}/icon-512.png`;
  if (s.legal.companyName) data.legalName = s.legal.companyName;
  if (hours.length)
    data.openingHoursSpecification = hours.map((h) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: `https://schema.org/${DAY[h.dayOfWeek]}`, opens: h.opensAt, closes: h.closesAt }));
  const sameAs = [s.contact.instagram && (s.contact.instagram.startsWith("http") ? s.contact.instagram : `https://instagram.com/${s.contact.instagram.replace("@", "")}`), s.contact.facebook].filter(Boolean);
  if (sameAs.length) data.sameAs = sameAs;
  if (reviews && reviews.count > 0) data.aggregateRating = { "@type": "AggregateRating", ratingValue: reviews.average.toFixed(1), reviewCount: reviews.count, bestRating: 5 };
  return data;
}

export function JsonLd({ data }: { data: unknown }) {
  // JSON.stringify + escape de "<" impede injeção de HTML via dados configurados
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: `${SITE_URL}${it.path}` })),
  };
}
