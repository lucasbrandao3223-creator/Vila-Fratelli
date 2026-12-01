import "server-only";
import { cache } from "react";
import { and, asc, eq, inArray, ne, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getSettings } from "./settings";
import {
  bestPromotionPrice,
  isPromotionActive,
  startingPrice,
  type CatalogGroup,
  type CatalogProduct,
  type CatalogPromotion,
  type CatalogSize,
  type PricingCatalog,
} from "@/lib/pricing/engine";

export type MenuCategory = { id: string; slug: string; name: string; description: string | null; kind: "pizza" | "other"; productCount: number };

export type MenuProduct = {
  id: string;
  slug: string;
  name: string;
  description: string;
  ingredients: string[];
  type: "pizza" | "simple" | "combo";
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  imageUrl: string | null;
  imageAlt: string | null;
  prepTimeMinutes: number | null;
  featured: boolean;
  isNew: boolean;
  tags: string[];
  createdAt: string;
  soldCount: number;
  popularity: number;
  price: { original: number; price: number; hasSizes: boolean } | null;
  /** Tem escolha obrigatória (ex.: meia/inteira, tipo de pão): abre a tela do produto em vez de ir direto ao carrinho. */
  needsChoice: boolean;
  promoName: string | null;
  comboIncludes: string[];
};

export type Catalog = {
  categories: MenuCategory[];
  products: MenuProduct[];
  pricing: PricingCatalog;
  activePromotions: (typeof schema.promotions.$inferSelect)[];
};

export const getCatalog = cache(async (): Promise<Catalog> => {
  const settings = await getSettings();
  const now = new Date();

  const [cats, sizeRows, groupRows, optionRows, productRows, priceRows, linkRows, promoRows, salesRows, favRows] = await Promise.all([
    db.select().from(schema.categories).where(eq(schema.categories.active, true)).orderBy(asc(schema.categories.sortOrder), asc(schema.categories.name)),
    db.select().from(schema.sizes).where(eq(schema.sizes.active, true)).orderBy(asc(schema.sizes.sortOrder)),
    db.select().from(schema.optionGroups).where(eq(schema.optionGroups.active, true)).orderBy(asc(schema.optionGroups.sortOrder)),
    db.select().from(schema.options).where(eq(schema.options.active, true)).orderBy(asc(schema.options.sortOrder), asc(schema.options.name)),
    db.select().from(schema.products).where(eq(schema.products.active, true)).orderBy(asc(schema.products.sortOrder), asc(schema.products.name)),
    db.select().from(schema.productPrices),
    db.select().from(schema.productOptionGroups),
    db.select().from(schema.promotions).where(eq(schema.promotions.active, true)),
    db
      .select({ productId: schema.orderItems.productId, qty: sql<number>`coalesce(sum(${schema.orderItems.quantity}), 0)::int` })
      .from(schema.orderItems)
      .innerJoin(schema.orders, eq(schema.orders.id, schema.orderItems.orderId))
      .where(and(ne(schema.orders.status, "canceled"), sql`${schema.orders.createdAt} > now() - interval '90 days'`))
      .groupBy(schema.orderItems.productId),
    db.select({ productId: schema.favorites.productId, n: sql<number>`count(*)::int` }).from(schema.favorites).groupBy(schema.favorites.productId),
  ]);

  const catById = new Map(cats.map((c) => [c.id, c]));
  const sizes: Record<string, CatalogSize> = {};
  for (const s of sizeRows) sizes[s.id] = { id: s.id, name: s.name, maxFlavors: s.maxFlavors, slices: s.slices, diameterCm: s.diameterCm, sortOrder: s.sortOrder };

  const groups: Record<string, CatalogGroup> = {};
  for (const g of groupRows) groups[g.id] = { id: g.id, name: g.name, kind: g.kind, minSelect: g.minSelect, maxSelect: g.maxSelect, options: [] };
  for (const o of optionRows) groups[o.groupId]?.options.push({ id: o.id, groupId: o.groupId, name: o.name, priceCents: o.priceCents, pricesBySize: o.pricesBySize ?? null });

  const pricesByProduct = new Map<string, Record<string, number>>();
  for (const p of priceRows) {
    if (!sizes[p.sizeId]) continue;
    const m = pricesByProduct.get(p.productId) ?? {};
    m[p.sizeId] = p.priceCents;
    pricesByProduct.set(p.productId, m);
  }
  const groupsByProduct = new Map<string, string[]>();
  for (const l of linkRows) if (groups[l.groupId]) groupsByProduct.set(l.productId, [...(groupsByProduct.get(l.productId) ?? []), l.groupId]);

  const promotions: CatalogPromotion[] = promoRows.map((p) => ({
    id: p.id,
    name: p.name,
    discountType: p.discountType,
    value: p.value,
    scope: p.scope,
    categoryIds: p.categoryIds,
    productIds: p.productIds,
    daysOfWeek: p.daysOfWeek,
    startsAt: p.startsAt?.toISOString() ?? null,
    endsAt: p.endsAt?.toISOString() ?? null,
  }));

  const pricingProducts: Record<string, CatalogProduct> = {};
  for (const p of productRows) {
    const cat = catById.get(p.categoryId);
    if (!cat) continue;
    pricingProducts[p.id] = {
      id: p.id,
      slug: p.slug,
      name: p.name,
      type: p.type,
      categoryId: p.categoryId,
      categoryKind: cat.kind,
      basePriceCents: p.basePriceCents,
      prices: pricesByProduct.get(p.id) ?? {},
      groupIds: groupsByProduct.get(p.id) ?? [],
      ingredients: p.ingredients,
      allowHalf: p.allowHalf,
      combo: p.comboConfig ? { slots: p.comboConfig.slots.filter((s) => sizes[s.sizeId]), includes: p.comboConfig.includes } : null,
    };
  }

  const pricing: PricingCatalog = {
    products: pricingProducts,
    sizes,
    groups,
    promotions,
    halfHalfRule: settings.ordering.halfHalfRule,
    maxQuantity: settings.ordering.maxQuantityPerItem,
    tz: settings.timezone,
  };

  const sold = new Map(salesRows.map((r) => [r.productId, Number(r.qty)]));
  const favs = new Map(favRows.map((r) => [r.productId, Number(r.n)]));

  const products: MenuProduct[] = [];
  for (const p of productRows) {
    const cp = pricingProducts[p.id];
    const cat = catById.get(p.categoryId);
    if (!cp || !cat) continue;
    const price = startingPrice(cp, pricing, now);
    if (!price) continue; // produto sem preço configurado não aparece no cardápio
    const basePrices = cp.type === "pizza" ? Object.values(cp.prices) : [cp.basePriceCents ?? 0];
    const promo = basePrices.map((b) => bestPromotionPrice(b, cp, promotions, now, pricing.tz).promotion).find(Boolean) ?? null;
    const soldCount = sold.get(p.id) ?? 0;
    const required = cp.groupIds.map((g) => groups[g]).filter((g) => g && g.minSelect > 0 && g.options.length > 0);
    // variação obrigatória com acréscimo (ex.: porção inteira): o preço mostrado é "a partir de"
    if (required.some((g) => g!.options.some((o) => o.priceCents > 0))) price.hasSizes = true;
    products.push({
      id: p.id,
      slug: p.slug,
      name: p.name,
      description: p.description,
      ingredients: p.ingredients,
      type: p.type,
      categoryId: p.categoryId,
      categorySlug: cat.slug,
      categoryName: cat.name,
      imageUrl: p.imageUrl,
      imageAlt: p.imageAlt,
      prepTimeMinutes: p.prepTimeMinutes,
      featured: p.featured,
      isNew: p.isNew,
      tags: p.tags,
      createdAt: p.createdAt.toISOString(),
      soldCount,
      popularity: soldCount + 3 * (favs.get(p.id) ?? 0) + (p.featured ? 5 : 0),
      price,
      needsChoice: required.length > 0,
      promoName: promo?.name ?? null,
      comboIncludes: p.comboConfig?.includes ?? [],
    });
  }

  const counts = new Map<string, number>();
  for (const p of products) counts.set(p.categoryId, (counts.get(p.categoryId) ?? 0) + 1);
  const categories: MenuCategory[] = cats
    .map((c) => ({ id: c.id, slug: c.slug, name: c.name, description: c.description, kind: c.kind, productCount: counts.get(c.id) ?? 0 }))
    .filter((c) => c.productCount > 0);

  // Promoções vigentes no período (inclusive as que valem só em alguns dias da semana)
  const activePromotions = promoRows.filter((p) => isPromotionActive({ ...promotions.find((x) => x.id === p.id)!, daysOfWeek: [] }, now, pricing.tz));

  return { categories, products, pricing, activePromotions };
});

/** Subconjunto do catálogo necessário para o personalizador de um produto (enviado ao navegador). */
export function customizerData(catalog: Catalog, productId: string) {
  const p = catalog.pricing.products[productId];
  if (!p) return null;
  const relevantIds = new Set<string>([p.id]);
  if (p.type === "pizza" && p.allowHalf) for (const x of Object.values(catalog.pricing.products)) if (x.type === "pizza" && x.allowHalf) relevantIds.add(x.id);
  if (p.type === "combo") {
    for (const slot of p.combo?.slots ?? [])
      for (const x of Object.values(catalog.pricing.products))
        if (x.type === "pizza" && (slot.categoryIds.length === 0 || slot.categoryIds.includes(x.categoryId))) relevantIds.add(x.id);
  }
  const products: Record<string, CatalogProduct> = {};
  for (const id of relevantIds) products[id] = catalog.pricing.products[id]!;
  const groups: PricingCatalog["groups"] = {};
  for (const gid of p.groupIds) if (catalog.pricing.groups[gid]) groups[gid] = catalog.pricing.groups[gid]!;
  return { ...catalog.pricing, products, groups } satisfies PricingCatalog;
}

export async function getProductBySlug(slug: string) {
  const catalog = await getCatalog();
  const product = catalog.products.find((p) => p.slug === slug) ?? null;
  return { catalog, product };
}

export async function productNamesByIds(ids: string[]) {
  if (!ids.length) return new Map<string, string>();
  const rows = await db.select({ id: schema.products.id, name: schema.products.name }).from(schema.products).where(inArray(schema.products.id, ids));
  return new Map(rows.map((r) => [r.id, r.name]));
}

/** Categorias de bebida alcoólica (pelo endereço da categoria) ou produtos marcados com a etiqueta "alcoolico". */
export const ALCOHOL_CATEGORY = /cerveja|vinho|drink|caipi|dose|licor|saque|destilad|alcool/;
export async function alcoholicProductIds(): Promise<string[]> {
  const rows = await db
    .select({ id: schema.products.id, tags: schema.products.tags, slug: schema.categories.slug })
    .from(schema.products)
    .innerJoin(schema.categories, eq(schema.categories.id, schema.products.categoryId));
  return rows.filter((r) => ALCOHOL_CATEGORY.test(r.slug) || r.tags.includes("alcoolico")).map((r) => r.id);
}
