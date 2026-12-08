import { getCatalog } from "@/lib/services/catalog";
import { getHours } from "@/lib/services/store";
import { getSettings } from "@/lib/services/settings";
import { defaultDescription } from "@/lib/seo";
import { SITE_URL } from "@/lib/env";
import { siteWhatsapp } from "@/lib/settings-schema";

/**
 * /llms.txt — resumo do site em Markdown para assistentes de IA (ChatGPT, Claude, Gemini, Perplexity).
 * Gerado a partir das configurações e do cardápio cadastrados: nada é inventado.
 */
export const revalidate = 3600;

const DAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export async function GET() {
  const [s, hours, catalog] = await Promise.all([getSettings(), getHours().catch(() => []), getCatalog().catch(() => null)]);
  const a = s.address;
  const lines: string[] = [`# ${s.store.name}`, "", `> ${s.store.description || defaultDescription(s)}`, ""];

  const info: string[] = [];
  if (a.street) info.push(`- Endereço: ${a.street}${a.number ? `, ${a.number}` : ""}${a.neighborhood ? ` — ${a.neighborhood}` : ""}${a.city ? `, ${a.city}${a.state ? `-${a.state}` : ""}` : ""}${a.cep ? `, CEP ${a.cep}` : ""}`);
  if (a.mapsUrl) info.push(`- Mapa: ${a.mapsUrl}`);
  if (siteWhatsapp(s)) info.push(`- WhatsApp: ${siteWhatsapp(s)}`);
  if (s.contact.phone && s.contact.phone !== siteWhatsapp(s)) info.push(`- Telefone: ${s.contact.phone}`);
  if (s.contact.instagram) info.push(`- Instagram: ${s.contact.instagram}`);
  const modes = [s.ordering.deliveryEnabled && "delivery", s.ordering.pickupEnabled && "retirada no balcão"].filter(Boolean);
  if (modes.length) info.push(`- Atendimento: ${modes.join(" e ")}, com pedido online pelo site`);
  const pay = [s.payments.cashEnabled && "dinheiro", s.payments.cardOnDeliveryEnabled && "cartão na entrega", (s.payments.pixEnabled || s.payments.pixOnDeliveryEnabled) && "Pix"].filter(Boolean);
  if (pay.length) info.push(`- Pagamento: ${pay.join(", ")}`);
  if (hours.length) {
    const byDay = DAYS.map((d, i) => {
      const h = hours.filter((r) => r.dayOfWeek === i);
      return `${d}: ${h.length ? h.map((r) => `${r.opensAt.slice(0, 5)}–${r.closesAt.slice(0, 5)}`).join(", ") : "fechado"}`;
    });
    info.push(`- Horário: ${byDay.join("; ")}`);
  }
  if (info.length) lines.push("## Informações", "", ...info, "");

  lines.push(
    "## Páginas",
    "",
    `- [Cardápio completo com preços](${SITE_URL}/cardapio): pizzas, bebidas e demais itens, com pedido online`,
    `- [Promoções](${SITE_URL}/promocoes)`,
    `- [Entrega e bairros atendidos](${SITE_URL}/entrega)`,
    `- [Sobre a pizzaria](${SITE_URL}/sobre)`,
    `- [Avaliações de clientes](${SITE_URL}/avaliacoes)`,
    `- [Contato](${SITE_URL}/contato)`,
    "",
  );

  if (catalog?.categories.length) {
    lines.push("## Cardápio", "");
    for (const c of catalog.categories) {
      const items = catalog.products.filter((p) => p.categoryId === c.id);
      if (!items.length) continue;
      lines.push(`### ${c.name}`, "");
      for (const p of items) lines.push(`- [${p.name}](${SITE_URL}/cardapio/${p.slug})${p.price ? `: ${p.price.hasSizes ? "a partir de " : ""}${brl(p.price.price)}` : ""}${p.description ? ` — ${p.description}` : ""}`);
      lines.push("");
    }
  }

  lines.push("## Políticas", "", `- [Termos de uso](${SITE_URL}/termos)`, `- [Política de privacidade](${SITE_URL}/privacidade)`, `- [Política de cookies](${SITE_URL}/cookies)`, `- [Trocas e reembolso](${SITE_URL}/reembolso)`, "");

  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400" } });
}
