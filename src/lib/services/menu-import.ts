import "server-only";
import { eq, ilike, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getSettings, saveSettings } from "./settings";
import menu from "@/data/cardapio-vila-fratelli.json";
import { normalizeDescription, normalizeIngredient, normalizeName } from "@/lib/text-normalize";

/**
 * Importa o cardápio real da Vila Fratelli (copiado do cardápio digital da pizzaria na CityFoods
 * em src/data/cardapio-vila-fratelli.json) e os dados da loja: endereço, CNPJ, telefones e horários.
 *
 * Substitui TODO o cardápio atual (categorias, tamanhos, bordas/adicionais e produtos).
 * Pedidos antigos não são afetados: cada item de pedido guarda nome e preço.
 * Também desativa o cupom e a promoção de exemplo e remove os bairros de exemplo.
 */

type MenuProduct = {
  slug: string;
  name: string;
  description: string;
  ingredients: string[];
  type: "pizza" | "simple";
  groups: string[];
  prices?: Record<string, number>;
  priceCents?: number;
  allowHalf?: boolean;
  image?: string;
};
type MenuFile = {
  source: string;
  store: {
    companyName: string;
    cnpj: string;
    whatsapp: string;
    phone: string;
    address: { street: string; number: string; complement: string; neighborhood: string; city: string; state: string; cep: string; mapsUrl: string };
    hours: { dayOfWeek: number; opensAt: string; closesAt: string }[];
    payments: string[];
  };
  sizes: { key: string; name: string; slices: number | null; maxFlavors: number; sortOrder: number }[];
  groups: { key: string; name: string; kind: "crust" | "extra" | "other"; minSelect: number; maxSelect: number; options: { name: string; priceCents: number }[] }[];
  categories: { slug: string; name: string; kind: "pizza" | "other"; description: string | null; products: MenuProduct[] }[];
};

const data = menu as MenuFile;

export function menuImportSummary() {
  const products = data.categories.reduce((n, c) => n + c.products.length, 0);
  return { categories: data.categories.length, products, withPhoto: data.categories.reduce((n, c) => n + c.products.filter((p) => p.image).length, 0), source: data.source };
}

export async function importRealMenu() {
  const summary = menuImportSummary();
  await db.transaction(async (tx) => {
    // 1) limpa o cardápio atual (pedidos guardam nome/preço; favoritos e vínculos caem junto)
    await tx.delete(schema.products);
    await tx.delete(schema.optionGroups);
    await tx.delete(schema.sizes);
    await tx.delete(schema.categories);

    // 2) categorias e tamanhos
    const cats = await tx
      .insert(schema.categories)
      .values(data.categories.map((c, i) => ({ slug: c.slug, name: c.name, kind: c.kind, description: c.description, sortOrder: i + 1 })))
      .returning({ id: schema.categories.id, slug: schema.categories.slug });
    const catId = Object.fromEntries(cats.map((c) => [c.slug, c.id]));
    const sizes = await tx
      .insert(schema.sizes)
      .values(data.sizes.map((s) => ({ name: s.name, slices: s.slices, maxFlavors: s.maxFlavors, sortOrder: s.sortOrder })))
      .returning({ id: schema.sizes.id, name: schema.sizes.name });
    const sizeId = Object.fromEntries(data.sizes.map((s) => [s.key, sizes.find((r) => r.name === s.name)!.id]));

    // 3) bordas, adicionais e variações
    const groupId: Record<string, string> = {};
    for (const [i, g] of data.groups.entries()) {
      const [row] = await tx.insert(schema.optionGroups).values({ name: g.name, kind: g.kind, minSelect: g.minSelect, maxSelect: g.maxSelect, sortOrder: i + 1 }).returning({ id: schema.optionGroups.id });
      groupId[g.key] = row!.id;
      if (g.options.length) await tx.insert(schema.options).values(g.options.map((o, j) => ({ groupId: row!.id, name: o.name, priceCents: o.priceCents, sortOrder: j + 1 })));
    }

    // 4) produtos, preços por tamanho e vínculos com os grupos
    let order = 0;
    for (const c of data.categories) {
      const rows = await tx
        .insert(schema.products)
        .values(
          c.products.map((p) => ({
            slug: p.slug,
            name: normalizeName(p.name),
            description: normalizeDescription(p.description),
            ingredients: p.ingredients.map(normalizeIngredient),
            categoryId: catId[c.slug]!,
            type: p.type,
            basePriceCents: p.type === "pizza" ? null : (p.priceCents ?? 0),
            imageUrl: p.image ?? null,
            imageAlt: p.image ? p.name : null,
            allowHalf: p.allowHalf ?? true,
            sortOrder: order++,
          })),
        )
        .returning({ id: schema.products.id, slug: schema.products.slug });
      const id = Object.fromEntries(rows.map((r) => [r.slug, r.id]));
      const prices = c.products.flatMap((p) => Object.entries(p.prices ?? {}).map(([k, cents]) => ({ productId: id[p.slug]!, sizeId: sizeId[k]!, priceCents: cents })));
      if (prices.length) await tx.insert(schema.productPrices).values(prices);
      const links = c.products.flatMap((p) => p.groups.map((g) => ({ productId: id[p.slug]!, groupId: groupId[g]! })));
      if (links.length) await tx.insert(schema.productOptionGroups).values(links);
    }

    // 5) horários de funcionamento
    await tx.delete(schema.businessHours);
    await tx.insert(schema.businessHours).values(data.store.hours);

    // 6) remove os dados de exemplo que sobraram
    await tx.delete(schema.neighborhoods).where(ilike(schema.neighborhoods.name, "Bairro Exemplo%"));
    await tx.update(schema.coupons).set({ active: false }).where(inArray(sql`upper(${schema.coupons.code})`, ["BEMVINDO10"]));
    await tx.update(schema.promotions).set({ active: false }).where(ilike(schema.promotions.name, "%(exemplo)%"));
  });

  // 7) dados da loja (mantém o que já foi preenchido no painel quando não vier da CityFoods)
  const s = await getSettings();
  const st = data.store;
  await saveSettings({
    store: { ...s.store, name: s.store.name || "Vila Fratelli Pizzaria" },
    contact: { ...s.contact, whatsapp: s.contact.whatsapp || st.whatsapp, phone: s.contact.phone || st.phone },
    address: s.address.street ? s.address : st.address,
    legal: { ...s.legal, companyName: s.legal.companyName || st.companyName, cnpj: s.legal.cnpj || st.cnpj, sellsAlcohol: true },
    payments: {
      ...s.payments,
      cashEnabled: st.payments.includes("Dinheiro"),
      cardOnDeliveryEnabled: st.payments.some((p) => p.startsWith("Cartão")),
      cardBrandsNote: s.payments.cardBrandsNote || "Crédito e débito",
    },
    seo: { ...s.seo, title: s.seo.title || `Vila Fratelli Pizzaria | ${st.address.city}-${st.address.state}` },
    meta: { ...s.meta, demoData: false },
  });
  return summary;
}

/** Já foi importado? (há produtos com as fotos do cardápio real) */
export async function realMenuImported() {
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.products).where(eq(schema.products.slug, data.categories[0]!.products[0]!.slug));
  return Number(row?.n ?? 0) > 0;
}
