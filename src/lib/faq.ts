import type { Settings } from "@/lib/settings-schema";
import { formatMoney } from "@/lib/utils";

/** Perguntas frequentes montadas só com dados cadastrados (nada inventado). */
export function buildFaq(
  s: Settings,
  data: { hoursText: string[]; neighborhoods: { name: string; feeCents: number }[]; sizes: { name: string; maxFlavors: number }[] },
): { q: string; a: string }[] {
  const faq: { q: string; a: string }[] = [];
  const city = s.address.city;
  if (data.hoursText.length) faq.push({ q: "Qual o horário de funcionamento?", a: `${data.hoursText.join("; ")}.` });
  if (s.ordering.deliveryEnabled && data.neighborhoods.length) {
    const fees = data.neighborhoods.map((n) => n.feeCents);
    const min = Math.min(...fees);
    const max = Math.max(...fees);
    faq.push({
      q: `Vocês entregam no meu bairro${city ? ` em ${city}` : ""}?`,
      a: `Entregamos em ${data.neighborhoods.length} bairro${data.neighborhoods.length > 1 ? "s" : ""}${city ? ` de ${city}` : ""}, com taxa ${min === max ? `de ${min ? formatMoney(min) : "grátis"}` : `de ${min ? formatMoney(min) : "grátis"} a ${formatMoney(max)}`}, conforme o bairro. Consulte o seu na página de entrega.`,
    });
  }
  const pay = [
    (s.payments.pixEnabled && s.payments.pixKey) && "Pix (QR Code no site)",
    s.payments.pixOnDeliveryEnabled && !(s.payments.pixEnabled && s.payments.pixKey) && "Pix na entrega",
    s.payments.cashEnabled && "dinheiro (com troco)",
    s.payments.cardOnDeliveryEnabled && "cartão de crédito e débito na entrega",
  ].filter(Boolean) as string[];
  if (pay.length) faq.push({ q: "Quais as formas de pagamento?", a: `${pay.join(", ").replace(/, ([^,]*)$/, " e $1")}.`.replace(/^./, (c) => c.toUpperCase()) });
  const multi = data.sizes.filter((z) => z.maxFlavors > 1);
  if (data.sizes.length)
    faq.push({
      q: "Tem pizza meio a meio? Quais os tamanhos?",
      a: `Tamanhos: ${data.sizes.map((z) => z.name).join(", ")}.${multi.length ? ` Meio a meio (até ${Math.max(...multi.map((z) => z.maxFlavors))} sabores) nas pizzas ${multi.map((z) => z.name).join(", ")}, cobrado pelo ${s.ordering.halfHalfRule === "max" ? "sabor de maior valor" : "valor médio dos sabores"}.` : ""}`,
    });
  faq.push({ q: "Posso agendar o pedido?", a: s.ordering.schedulingEnabled ? "Sim. No fechamento do pedido, escolha “Agendar” e o horário em que quer receber." : "No momento, os pedidos são para agora, dentro do horário de funcionamento." });
  faq.push({ q: "Tem retirada no balcão?", a: s.ordering.pickupEnabled ? `Sim, sem taxa de entrega${s.address.street ? `, no endereço ${s.address.street}${s.address.number ? `, ${s.address.number}` : ""}` : ""}.` : "No momento trabalhamos só com entrega." });
  faq.push({ q: "Como acompanho meu pedido?", a: "Depois de pedir, você recebe um link para acompanhar cada etapa em tempo real. Também dá para consultar em “Acompanhar pedido” com o número do pedido e o telefone." });
  return faq;
}

export function faqJsonLd(faq: { q: string; a: string }[]) {
  return { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) };
}
