import { z } from "zod";

/**
 * Configurações da loja (editáveis no painel). Nenhuma informação real da pizzaria é inventada:
 * os campos começam vazios e o painel mostra um checklist do que falta preencher.
 */
const str = (max = 200) => z.string().trim().max(max).default("");

export const settingsSchema = z.object({
  store: z
    .object({
      name: str(80).transform((v) => v || "Vila Fratelli Pizzaria"),
      shortName: str(40).transform((v) => v || "Vila Fratelli"),
      slogan: str(160).transform((v) => v || "Sabor, qualidade e tradição em cada fatia!"),
      description: str(600),
      logoUrl: str(500),
      aboutTitle: str(120),
      aboutText: str(3000),
      foundedYear: str(4),
    })
    .prefault({}),
  contact: z
    .object({
      whatsapp: str(20),
      phone: str(20),
      email: str(120),
      instagram: str(120),
      facebook: str(200),
    })
    .prefault({}),
  address: z
    .object({
      street: str(160),
      number: str(20),
      complement: str(80),
      neighborhood: str(80),
      city: str(80),
      state: str(2),
      cep: str(9),
      mapsUrl: str(500),
    })
    .prefault({}),
  ordering: z
    .object({
      acceptingOrders: z.boolean().default(true),
      deliveryEnabled: z.boolean().default(true),
      pickupEnabled: z.boolean().default(true),
      pickupEtaMinutes: z.number().int().min(0).max(600).nullable().default(null),
      minOrderCents: z.number().int().min(0).default(0),
      /** Sem bairros cadastrados, o cliente digita o bairro e paga esta taxa (null = taxa a combinar). */
      openDeliveryFeeCents: z.number().int().min(0).max(100000).nullable().default(null),
      schedulingEnabled: z.boolean().default(false),
      schedulingMaxDays: z.number().int().min(0).max(14).default(2),
      schedulingLeadMinutes: z.number().int().min(0).max(1440).default(60),
      slotMinutes: z.number().int().min(10).max(240).default(30),
      halfHalfRule: z.enum(["max", "average"]).default("max"),
      maxQuantityPerItem: z.number().int().min(1).max(99).default(20),
      closedMessage: str(200),
    })
    .prefault({}),
  payments: z
    .object({
      pixEnabled: z.boolean().default(false),
      pixKeyType: z.enum(["cpf", "cnpj", "email", "phone", "random"]).default("random"),
      pixKey: str(140),
      pixMerchantName: str(25),
      pixMerchantCity: str(15),
      cashEnabled: z.boolean().default(true),
      /** Pix pago na hora da entrega/retirada (sem chave cadastrada no site). */
      pixOnDeliveryEnabled: z.boolean().default(true),
      cardOnDeliveryEnabled: z.boolean().default(true),
      cardBrandsNote: str(160),
      onlineEnabled: z.boolean().default(false),
    })
    .prefault({}),
  loyalty: z
    .object({
      enabled: z.boolean().default(false),
      pointsPerReal: z.number().min(0).max(100).default(1),
      minOrderCents: z.number().int().min(0).default(0),
      expireDays: z.number().int().min(0).max(3650).default(180),
      welcomeBonus: z.number().int().min(0).max(100000).default(0),
    })
    .prefault({}),
  automation: z
    .object({
      enabled: z.boolean().default(true),
      confirmAfter: z.number().int().min(0).max(120).default(0), // minutos após o pedido chegar
      preparingAfter: z.number().int().min(0).max(240).default(5), // minutos após confirmar
      readyAfter: z.number().int().min(1).max(240).default(25), // tempo de preparo
      autoDeliver: z.boolean().default(false),
      deliveryMinutes: z.number().int().min(1).max(240).default(30), // tempo médio de entrega/retirada
      waitPixPayment: z.boolean().default(false),
    })
    .prefault({}),
  reviews: z
    .object({
      googleReviewUrl: str(500),
    })
    .prefault({}),
  notifications: z
    .object({
      whatsappAutoStatus: z.boolean().default(false),
      emailOrderConfirmation: z.boolean().default(true),
    })
    .prefault({}),
  seo: z
    .object({
      title: str(70),
      description: str(170),
      keywords: str(300),
    })
    .prefault({}),
  analytics: z
    .object({
      ga4Id: str(30),
      gtmId: str(30),
      metaPixelId: str(30),
      googleSiteVerification: str(100),
    })
    .prefault({}),
  legal: z
    .object({
      companyName: str(120),
      cnpj: str(20),
      privacyEmail: str(120),
      privacyOfficer: str(120), // encarregado (LGPD) — opcional para agentes de pequeno porte
      refundDays: z.number().int().min(1).max(60).nullable().default(null), // prazo para devolver o dinheiro
      sellsAlcohol: z.boolean().default(false),
    })
    .prefault({}),
  maintenance: z
    .object({
      enabled: z.boolean().default(false),
      message: str(300),
    })
    .prefault({}),
  assistant: z
    .object({
      enabled: z.boolean().default(true),
      extraInfo: str(3000),
    })
    .prefault({}),
  meta: z.object({ demoData: z.boolean().default(false), lastBackupAt: z.string().max(40).nullable().default(null) }).prefault({}),
  timezone: z.string().default("America/Sao_Paulo"),
});

export type Settings = z.infer<typeof settingsSchema>;

/**
 * Números cadastrados que não existem no WhatsApp: os botões de WhatsApp somem do site enquanto o
 * número da loja for um destes. Quando a pizzaria cadastrar o número certo no painel, eles voltam sozinhos.
 */
const NOT_ON_WHATSAPP = new Set(["19992132183"]);

/** WhatsApp que pode aparecer para o cliente ("" = esconder os botões). */
export function siteWhatsapp(s: Settings): string {
  const digits = s.contact.whatsapp.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  return NOT_ON_WHATSAPP.has(digits) ? "" : s.contact.whatsapp;
}

export function parseSettings(data: unknown): Settings {
  const r = settingsSchema.safeParse(data ?? {});
  if (r.success) return r.data;
  // dados corrompidos/antigos: volta aos padrões sem derrubar o site
  return settingsSchema.parse({});
}

export function storeAddressLine(s: Settings) {
  const a = s.address;
  if (!a.street) return "";
  return [`${a.street}${a.number ? `, ${a.number}` : ""}`, a.complement, a.neighborhood, a.city && a.state ? `${a.city} - ${a.state}` : a.city]
    .filter(Boolean)
    .join(" · ");
}

/** Itens que o administrador ainda precisa configurar antes de publicar. */
export function setupChecklist(s: Settings, counts: { neighborhoods: number; hours: number; products: number }) {
  const items: { label: string; done: boolean; href: string }[] = [
    { label: "WhatsApp da loja", done: !!s.contact.whatsapp, href: "/admin/configuracoes#contato" },
    { label: "Telefone de contato", done: !!s.contact.phone, href: "/admin/configuracoes#contato" },
    { label: "Endereço da pizzaria", done: !!s.address.street && !!s.address.city, href: "/admin/configuracoes#endereco" },
    { label: "Horários de funcionamento", done: counts.hours > 0, href: "/admin/entrega#horarios" },
    { label: "Bairros atendidos e taxas", done: counts.neighborhoods > 0 || !s.ordering.deliveryEnabled, href: "/admin/entrega" },
    { label: "Produtos com preços revisados", done: counts.products > 0, href: "/admin/produtos" },
    { label: "Chave Pix (se aceitar Pix)", done: !s.payments.pixEnabled || !!s.payments.pixKey, href: "/admin/configuracoes#pagamentos" },
    { label: "Texto \"Sobre nós\"", done: !!s.store.aboutText, href: "/admin/configuracoes#loja" },
    { label: "Razão social e CNPJ (rodapé e políticas)", done: !!s.legal.companyName && !!s.legal.cnpj, href: "/admin/configuracoes#legal" },
    { label: "E-mail para pedidos de privacidade (LGPD)", done: !!(s.legal.privacyEmail || s.contact.email), href: "/admin/configuracoes#legal" },
    { label: "Prazo de reembolso", done: s.legal.refundDays !== null, href: "/admin/configuracoes#legal" },
    { label: "Link de avaliação no Google (opcional)", done: !!s.reviews.googleReviewUrl, href: "/admin/configuracoes#avaliacoes-google" },
  ];
  return items;
}

/**
 * Onde o cliente avalia no Google: o link oficial de avaliação, se cadastrado; senão, a pizzaria no
 * Google Maps (pelo nome e endereço), onde ele toca em "Avaliações" → "Escrever uma avaliação".
 */
export function googleReviewTarget(s: Settings): { url: string; direct: boolean } | null {
  if (s.reviews.googleReviewUrl) return { url: s.reviews.googleReviewUrl, direct: true };
  const a = s.address;
  if (!s.store.name || !a.city) return null;
  const q = [s.store.name, a.street && `${a.street}${a.number ? `, ${a.number}` : ""}`, a.city, a.state].filter(Boolean).join(", ");
  return { url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`, direct: false };
}
