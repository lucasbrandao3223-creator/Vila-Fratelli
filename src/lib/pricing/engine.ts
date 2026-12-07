/**
 * Motor de preços — código puro, sem acesso a banco.
 * É usado no navegador (para exibir valores enquanto o cliente monta o pedido)
 * e no servidor (fonte da verdade: o pedido é sempre recalculado aqui antes de ser gravado).
 * Todos os valores em centavos.
 */
import { zonedParts, DEFAULT_TZ } from "../time";

export type HalfHalfRule = "max" | "average";

export type CatalogSize = { id: string; name: string; maxFlavors: number; slices: number | null; diameterCm: number | null; sortOrder: number };
export type CatalogOption = { id: string; groupId: string; name: string; priceCents: number; pricesBySize: Record<string, number> | null };
export type CatalogGroup = { id: string; name: string; kind: "crust" | "extra" | "other"; minSelect: number; maxSelect: number; options: CatalogOption[] };
export type CatalogComboSlot = { label: string; sizeId: string; categoryIds: string[]; maxFlavors: number };
export type CatalogProduct = {
  id: string;
  slug: string;
  name: string;
  type: "pizza" | "simple" | "combo";
  categoryId: string;
  categoryKind: "pizza" | "other";
  basePriceCents: number | null;
  prices: Record<string, number>; // sizeId -> centavos (pizzas)
  groupIds: string[];
  ingredients: string[];
  allowHalf: boolean;
  combo: { slots: CatalogComboSlot[]; includes: string[] } | null;
};
export type CatalogPromotion = {
  id: string;
  name: string;
  discountType: "percent" | "fixed";
  value: number;
  scope: "all" | "category" | "product";
  categoryIds: string[];
  productIds: string[];
  daysOfWeek: number[];
  startsAt: string | null;
  endsAt: string | null;
};
export type PricingCatalog = {
  products: Record<string, CatalogProduct>;
  sizes: Record<string, CatalogSize>;
  groups: Record<string, CatalogGroup>;
  promotions: CatalogPromotion[];
  halfHalfRule: HalfHalfRule;
  maxQuantity: number;
  tz?: string;
};

export type LineConfig = {
  productId: string;
  quantity: number;
  sizeId?: string | null;
  flavorIds?: string[];
  optionIds?: string[];
  removedIngredients?: string[];
  notes?: string;
  combo?: { flavorIds: string[] }[];
};

export type LineDetails = {
  sizeName?: string;
  flavors?: { id: string; name: string }[];
  options?: { id: string; name: string; group: string; priceCents: number }[];
  removedIngredients?: string[];
  combo?: { label: string; flavors: string[] }[];
  originalUnitPriceCents?: number;
};

export type PricedLine =
  | {
      ok: true;
      productId: string;
      name: string;
      categoryId: string;
      quantity: number;
      unitPriceCents: number;
      originalUnitPriceCents: number;
      totalCents: number;
      details: LineDetails;
      config: LineConfig;
    }
  | { ok: false; productId: string; error: string };

export const MAX_NOTES = 200;

/** Promoção ativa no instante `now`? */
export function isPromotionActive(p: CatalogPromotion, now: Date, tz = DEFAULT_TZ) {
  if (p.startsAt && new Date(p.startsAt) > now) return false;
  if (p.endsAt && new Date(p.endsAt) < now) return false;
  if (p.daysOfWeek.length > 0 && !p.daysOfWeek.includes(zonedParts(now, tz).dayOfWeek)) return false;
  return true;
}

function promotionApplies(p: CatalogPromotion, product: Pick<CatalogProduct, "id" | "categoryId">) {
  if (p.scope === "all") return true;
  if (p.scope === "category") return p.categoryIds.includes(product.categoryId);
  return p.productIds.includes(product.id);
}

export function applyDiscount(price: number, p: Pick<CatalogPromotion, "discountType" | "value">) {
  const off = p.discountType === "percent" ? Math.round((price * Math.min(Math.max(p.value, 0), 100)) / 100) : Math.max(p.value, 0);
  return Math.max(0, price - off);
}

/** Melhor preço promocional para um produto (maior desconto entre as promoções aplicáveis). */
export function bestPromotionPrice(
  price: number,
  product: Pick<CatalogProduct, "id" | "categoryId">,
  promotions: CatalogPromotion[],
  now: Date,
  tz?: string,
): { price: number; promotion: CatalogPromotion | null } {
  let best = price;
  let bestPromo: CatalogPromotion | null = null;
  for (const p of promotions) {
    if (!promotionApplies(p, product) || !isPromotionActive(p, now, tz)) continue;
    const v = applyDiscount(price, p);
    if (v < best) {
      best = v;
      bestPromo = p;
    }
  }
  return { price: best, promotion: bestPromo };
}

export function optionPrice(o: CatalogOption, sizeId?: string | null) {
  if (sizeId && o.pricesBySize && typeof o.pricesBySize[sizeId] === "number") return o.pricesBySize[sizeId]!;
  return o.priceCents;
}

export function combineHalf(prices: number[], rule: HalfHalfRule) {
  if (prices.length === 0) return 0;
  if (rule === "average") return Math.ceil(prices.reduce((a, b) => a + b, 0) / prices.length);
  return Math.max(...prices);
}

/** Menor preço "a partir de" exibido no cardápio. */
export function startingPrice(product: CatalogProduct, catalog: PricingCatalog, now: Date) {
  const base =
    product.type === "pizza"
      ? Object.entries(product.prices)
          .filter(([sizeId]) => catalog.sizes[sizeId])
          .map(([, v]) => v)
      : product.basePriceCents !== null
        ? [product.basePriceCents]
        : [];
  if (base.length === 0) return null;
  const original = Math.min(...base);
  const promo = Math.min(...base.map((b) => bestPromotionPrice(b, product, catalog.promotions, now, catalog.tz).price));
  return { original, price: promo, hasSizes: product.type === "pizza" && base.length > 1 };
}

const unique = <T,>(a: T[]) => Array.from(new Set(a));

export function priceLine(config: LineConfig, catalog: PricingCatalog, now: Date): PricedLine {
  const fail = (error: string): PricedLine => ({ ok: false, productId: config.productId, error });
  const product = catalog.products[config.productId];
  if (!product) return fail("Produto indisponível no momento.");

  const qty = config.quantity;
  if (!Number.isInteger(qty) || qty < 1 || qty > catalog.maxQuantity) return fail(`Quantidade inválida (1 a ${catalog.maxQuantity}).`);
  const notes = (config.notes ?? "").trim();
  if (notes.length > MAX_NOTES) return fail(`Observação muito longa (máx. ${MAX_NOTES} caracteres).`);

  const details: LineDetails = {};
  let unit = 0;
  let original = 0;
  let sizeId: string | null = null;
  let flavorIds: string[] = [];
  let removed: string[] = [];

  if (product.type === "pizza") {
    sizeId = config.sizeId ?? null;
    const size = sizeId ? catalog.sizes[sizeId] : undefined;
    if (!size) return fail("Escolha um tamanho disponível.");
    details.sizeName = size.name;

    flavorIds = unique(config.flavorIds && config.flavorIds.length ? config.flavorIds : [product.id]);
    if (flavorIds[0] !== product.id) flavorIds = unique([product.id, ...flavorIds]);
    if (flavorIds.length > size.maxFlavors) return fail(`O tamanho ${size.name} permite até ${size.maxFlavors} sabor(es).`);
    if (flavorIds.length > 1 && !product.allowHalf) return fail("Este sabor não pode ser combinado com outro.");

    const flavorPrices: number[] = [];
    const flavorOriginals: number[] = [];
    const flavors: { id: string; name: string }[] = [];
    for (const fid of flavorIds) {
      const f = catalog.products[fid];
      if (!f || f.type !== "pizza") return fail("Um dos sabores escolhidos não está disponível.");
      if (flavorIds.length > 1 && !f.allowHalf) return fail(`O sabor ${f.name} não pode ser combinado.`);
      const p = f.prices[size.id];
      if (typeof p !== "number") return fail(`O sabor ${f.name} não está disponível no tamanho ${size.name}.`);
      flavorOriginals.push(p);
      flavorPrices.push(bestPromotionPrice(p, f, catalog.promotions, now, catalog.tz).price);
      flavors.push({ id: f.id, name: f.name });
    }
    details.flavors = flavors;
    unit = combineHalf(flavorPrices, catalog.halfHalfRule);
    original = combineHalf(flavorOriginals, catalog.halfHalfRule);

    const allIngredients = new Set(flavorIds.flatMap((id) => catalog.products[id]!.ingredients));
    removed = unique((config.removedIngredients ?? []).map((s) => s.trim()).filter(Boolean));
    for (const r of removed) if (!allIngredients.has(r)) return fail("Ingrediente para remoção inválido.");
    if (removed.length) details.removedIngredients = removed;
  } else if (product.type === "combo") {
    if (product.basePriceCents === null) return fail("Combo sem preço configurado.");
    original = product.basePriceCents;
    unit = bestPromotionPrice(original, product, catalog.promotions, now, catalog.tz).price;
    const slots = product.combo?.slots ?? [];
    const picks = config.combo ?? [];
    if (picks.length !== slots.length) return fail("Escolha os sabores de todas as pizzas do combo.");
    details.combo = [];
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i]!;
      const ids = unique(picks[i]!.flavorIds ?? []);
      if (ids.length < 1 || ids.length > Math.max(1, slot.maxFlavors)) return fail(`${slot.label}: escolha de 1 a ${slot.maxFlavors} sabor(es).`);
      const names: string[] = [];
      for (const fid of ids) {
        const f = catalog.products[fid];
        if (!f || f.type !== "pizza") return fail(`${slot.label}: sabor indisponível.`);
        if (slot.categoryIds.length && !slot.categoryIds.includes(f.categoryId)) return fail(`${slot.label}: sabor não incluído neste combo.`);
        if (typeof f.prices[slot.sizeId] !== "number") return fail(`${slot.label}: sabor ${f.name} indisponível nesse tamanho.`);
        if (ids.length > 1 && !f.allowHalf) return fail(`${slot.label}: o sabor ${f.name} não pode ser combinado.`);
        names.push(f.name);
      }
      details.combo.push({ label: slot.label, flavors: names });
    }
  } else {
    if (product.basePriceCents === null) return fail("Produto sem preço configurado.");
    original = product.basePriceCents;
    unit = bestPromotionPrice(original, product, catalog.promotions, now, catalog.tz).price;
  }

  // Adicionais / bordas
  const optionIds = unique(config.optionIds ?? []);
  const selectedByGroup = new Map<string, number>();
  const opts: NonNullable<LineDetails["options"]> = [];
  for (const oid of optionIds) {
    let found: { g: CatalogGroup; o: CatalogOption } | null = null;
    for (const gid of product.groupIds) {
      const g = catalog.groups[gid];
      const o = g?.options.find((x) => x.id === oid);
      if (g && o) {
        found = { g, o };
        break;
      }
    }
    if (!found) return fail("Um adicional escolhido não está disponível.");
    const price = optionPrice(found.o, sizeId);
    selectedByGroup.set(found.g.id, (selectedByGroup.get(found.g.id) ?? 0) + 1);
    opts.push({ id: found.o.id, name: found.o.name, group: found.g.name, priceCents: price });
    unit += price;
    original += price;
  }
  for (const gid of product.groupIds) {
    const g = catalog.groups[gid];
    if (!g) continue;
    const n = selectedByGroup.get(gid) ?? 0;
    if (n < g.minSelect) return fail(g.minSelect === 1 ? `Escolha uma opção em “${g.name}”.` : `Escolha pelo menos ${g.minSelect} opções em “${g.name}”.`);
    if (g.maxSelect > 0 && n > g.maxSelect) return fail(g.maxSelect === 1 ? `Escolha só uma opção em “${g.name}”.` : `Escolha no máximo ${g.maxSelect} opções em “${g.name}”.`);
  }
  if (opts.length) details.options = opts;
  if (original !== unit) details.originalUnitPriceCents = original;

  const name =
    product.type === "pizza" && details.flavors && details.flavors.length > 1
      ? `Pizza ${details.flavors.map((f) => f.name).join(" / ")}`
      : product.name;

  return {
    ok: true,
    productId: product.id,
    name,
    categoryId: product.categoryId,
    quantity: qty,
    unitPriceCents: unit,
    originalUnitPriceCents: original,
    totalCents: unit * qty,
    details,
    config: {
      productId: product.id,
      quantity: qty,
      sizeId,
      flavorIds: product.type === "pizza" ? flavorIds : undefined,
      optionIds,
      removedIngredients: removed,
      notes: notes || undefined,
      combo: product.type === "combo" ? config.combo : undefined,
    },
  };
}

// ───────── Cupons ─────────

export type CouponRule = {
  code: string;
  discountType: "percent" | "fixed" | "free_delivery";
  value: number;
  minOrderCents: number;
  maxDiscountCents: number | null;
  categoryIds: string[];
  startsAt: Date | string | null;
  endsAt: Date | string | null;
  active: boolean;
};

export type CouponEvaluation = { ok: true; discountCents: number; freeDelivery: boolean } | { ok: false; error: string };

export function evaluateCoupon(
  c: CouponRule,
  ctx: { lines: { categoryId: string; totalCents: number }[]; deliveryFeeCents: number; now: Date },
): CouponEvaluation {
  if (!c.active) return { ok: false, error: "Cupom inválido ou expirado." };
  if (c.startsAt && new Date(c.startsAt) > ctx.now) return { ok: false, error: "Este cupom ainda não está válido." };
  if (c.endsAt && new Date(c.endsAt) < ctx.now) return { ok: false, error: "Este cupom expirou." };
  const subtotal = ctx.lines.reduce((a, l) => a + l.totalCents, 0);
  if (subtotal < c.minOrderCents) return { ok: false, error: `Pedido mínimo para este cupom: R$ ${(c.minOrderCents / 100).toFixed(2).replace(".", ",")}.` };
  const eligible = c.categoryIds.length ? ctx.lines.filter((l) => c.categoryIds.includes(l.categoryId)).reduce((a, l) => a + l.totalCents, 0) : subtotal;
  if (c.discountType !== "free_delivery" && eligible <= 0) return { ok: false, error: "Nenhum item do carrinho é válido para este cupom." };

  let discount = 0;
  if (c.discountType === "percent") discount = Math.round((eligible * Math.min(Math.max(c.value, 0), 100)) / 100);
  else if (c.discountType === "fixed") discount = Math.min(Math.max(c.value, 0), eligible);
  else {
    if (ctx.deliveryFeeCents <= 0) return { ok: false, error: "Este cupom é de frete grátis e seu pedido não tem taxa de entrega." };
    return { ok: true, discountCents: ctx.deliveryFeeCents, freeDelivery: true };
  }
  if (c.maxDiscountCents !== null && c.maxDiscountCents >= 0) discount = Math.min(discount, c.maxDiscountCents);
  return { ok: true, discountCents: Math.max(0, discount), freeDelivery: false };
}

/** Total final, nunca negativo. Descontos não podem exceder subtotal + taxa. */
export function computeTotal(input: { subtotalCents: number; deliveryFeeCents: number; discountCents: number }) {
  const gross = Math.max(0, input.subtotalCents) + Math.max(0, input.deliveryFeeCents);
  const discount = Math.min(Math.max(0, input.discountCents), gross);
  return { discountCents: discount, totalCents: gross - discount };
}
