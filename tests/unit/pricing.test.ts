import { describe, expect, it } from "vitest";
import { priceLine, evaluateCoupon, computeTotal, combineHalf, bestPromotionPrice, startingPrice, type PricingCatalog } from "@/lib/pricing/engine";

const S_M = "00000000-0000-4000-8000-000000000001";
const S_G = "00000000-0000-4000-8000-000000000002";
const MARG = "10000000-0000-4000-8000-000000000001";
const CALA = "10000000-0000-4000-8000-000000000002";
const NOHALF = "10000000-0000-4000-8000-000000000003";
const SODA = "10000000-0000-4000-8000-000000000004";
const COMBO = "10000000-0000-4000-8000-000000000005";
const CRUST = "20000000-0000-4000-8000-000000000001";
const EXTRA = "20000000-0000-4000-8000-000000000002";
const CAT_TRAD = "30000000-0000-4000-8000-000000000001";
const CAT_DRINK = "30000000-0000-4000-8000-000000000002";

function catalog(overrides: Partial<PricingCatalog> = {}): PricingCatalog {
  const pizza = (id: string, name: string, m: number, g: number, allowHalf = true) => ({
    id, slug: name.toLowerCase(), name, type: "pizza" as const, categoryId: CAT_TRAD, categoryKind: "pizza" as const, basePriceCents: null,
    prices: { [S_M]: m, [S_G]: g }, groupIds: [CRUST, EXTRA], ingredients: ["molho", "mussarela", "cebola"], allowHalf, combo: null,
  });
  return {
    products: {
      [MARG]: pizza(MARG, "Margherita", 4000, 5000),
      [CALA]: pizza(CALA, "Calabresa", 4500, 6000),
      [NOHALF]: pizza(NOHALF, "Especial", 7000, 9000, false),
      [SODA]: { id: SODA, slug: "soda", name: "Refrigerante", type: "simple", categoryId: CAT_DRINK, categoryKind: "other", basePriceCents: 800, prices: {}, groupIds: [], ingredients: [], allowHalf: false, combo: null },
      [COMBO]: { id: COMBO, slug: "combo", name: "Combo", type: "combo", categoryId: CAT_DRINK, categoryKind: "other", basePriceCents: 6500, prices: {}, groupIds: [], ingredients: [], allowHalf: false,
        combo: { slots: [{ label: "Pizza grande", sizeId: S_G, categoryIds: [CAT_TRAD], maxFlavors: 2 }], includes: ["Refrigerante"] } },
    },
    sizes: { [S_M]: { id: S_M, name: "Média", maxFlavors: 1, slices: 6, diameterCm: 30, sortOrder: 1 }, [S_G]: { id: S_G, name: "Grande", maxFlavors: 2, slices: 8, diameterCm: 35, sortOrder: 2 } },
    groups: {
      [CRUST]: { id: CRUST, name: "Borda", kind: "crust", minSelect: 0, maxSelect: 1, options: [
        { id: "40000000-0000-4000-8000-000000000001", groupId: CRUST, name: "Catupiry", priceCents: 800, pricesBySize: { [S_G]: 1000 } },
        { id: "40000000-0000-4000-8000-000000000002", groupId: CRUST, name: "Cheddar", priceCents: 800, pricesBySize: null } ] },
      [EXTRA]: { id: EXTRA, name: "Adicionais", kind: "extra", minSelect: 0, maxSelect: 3, options: [
        { id: "40000000-0000-4000-8000-000000000003", groupId: EXTRA, name: "Bacon", priceCents: 500, pricesBySize: null } ] },
    },
    promotions: [],
    halfHalfRule: "max",
    maxQuantity: 20,
    ...overrides,
  };
}
const now = new Date("2026-11-26T22:00:00Z");

describe("priceLine — pizzas", () => {
  it("preço de um sabor por tamanho", () => {
    const r = priceLine({ productId: MARG, sizeId: S_G, quantity: 2 }, catalog(), now);
    expect(r.ok && r.unitPriceCents).toBe(5000);
    expect(r.ok && r.totalCents).toBe(10000);
  });
  it("meio a meio pelo sabor mais caro", () => {
    const r = priceLine({ productId: MARG, sizeId: S_G, flavorIds: [MARG, CALA], quantity: 1 }, catalog(), now);
    expect(r.ok && r.unitPriceCents).toBe(6000);
    expect(r.ok && r.name).toBe("Pizza Margherita / Calabresa");
  });
  it("meio a meio pela média (arredonda para cima)", () => {
    const r = priceLine({ productId: MARG, sizeId: S_G, flavorIds: [MARG, CALA], quantity: 1 }, catalog({ halfHalfRule: "average" }), now);
    expect(r.ok && r.unitPriceCents).toBe(5500);
  });
  it("tamanho que não permite 2 sabores", () => {
    const r = priceLine({ productId: MARG, sizeId: S_M, flavorIds: [MARG, CALA], quantity: 1 }, catalog(), now);
    expect(r.ok).toBe(false);
  });
  it("sabor que não aceita meio a meio", () => {
    expect(priceLine({ productId: MARG, sizeId: S_G, flavorIds: [MARG, NOHALF], quantity: 1 }, catalog(), now).ok).toBe(false);
  });
  it("borda com preço por tamanho + adicional", () => {
    const r = priceLine({ productId: MARG, sizeId: S_G, optionIds: ["40000000-0000-4000-8000-000000000001", "40000000-0000-4000-8000-000000000003"], quantity: 1 }, catalog(), now);
    expect(r.ok && r.unitPriceCents).toBe(5000 + 1000 + 500);
  });
  it("respeita máximo de opções por grupo (1 borda)", () => {
    const r = priceLine({ productId: MARG, sizeId: S_G, optionIds: ["40000000-0000-4000-8000-000000000001", "40000000-0000-4000-8000-000000000002"], quantity: 1 }, catalog(), now);
    expect(r.ok).toBe(false);
  });
  it("rejeita quantidade inválida, zero, negativa e fracionada", () => {
    for (const q of [0, -1, 1.5, 21]) expect(priceLine({ productId: MARG, sizeId: S_G, quantity: q }, catalog(), now).ok).toBe(false);
  });
  it("rejeita ingrediente que não pertence ao sabor", () => {
    expect(priceLine({ productId: MARG, sizeId: S_G, quantity: 1, removedIngredients: ["ouro"] }, catalog(), now).ok).toBe(false);
    const ok = priceLine({ productId: MARG, sizeId: S_G, quantity: 1, removedIngredients: ["cebola"] }, catalog(), now);
    expect(ok.ok && ok.details.removedIngredients).toEqual(["cebola"]);
  });
  it("rejeita produto inexistente ou sem tamanho", () => {
    expect(priceLine({ productId: "x", quantity: 1 }, catalog(), now).ok).toBe(false);
    expect(priceLine({ productId: MARG, quantity: 1 }, catalog(), now).ok).toBe(false);
  });
  it("rejeita adicional de outro produto", () => {
    expect(priceLine({ productId: SODA, quantity: 1, optionIds: ["40000000-0000-4000-8000-000000000003"] }, catalog(), now).ok).toBe(false);
  });
});

describe("promoções", () => {
  const promo = { id: "p", name: "Terça", discountType: "percent" as const, value: 20, scope: "category" as const, categoryIds: [CAT_TRAD], productIds: [], daysOfWeek: [], startsAt: null, endsAt: null };
  it("aplica percentual por categoria", () => {
    const r = priceLine({ productId: MARG, sizeId: S_G, quantity: 1 }, catalog({ promotions: [promo] }), now);
    expect(r.ok && r.unitPriceCents).toBe(4000);
    expect(r.ok && r.originalUnitPriceCents).toBe(5000);
  });
  it("respeita dia da semana (26/11/2026 é quinta)", () => {
    const r = priceLine({ productId: MARG, sizeId: S_G, quantity: 1 }, catalog({ promotions: [{ ...promo, daysOfWeek: [2] }] }), now);
    expect(r.ok && r.unitPriceCents).toBe(5000);
  });
  it("respeita validade", () => {
    const r = priceLine({ productId: MARG, sizeId: S_G, quantity: 1 }, catalog({ promotions: [{ ...promo, endsAt: "2026-01-01T00:00:00Z" }] }), now);
    expect(r.ok && r.unitPriceCents).toBe(5000);
  });
  it("desconto fixo nunca deixa preço negativo", () => {
    expect(bestPromotionPrice(500, { id: SODA, categoryId: CAT_DRINK }, [{ ...promo, scope: "all", discountType: "fixed", value: 9999 }], now).price).toBe(0);
  });
  it("preço inicial do cardápio", () => {
    const c = catalog();
    expect(startingPrice(c.products[MARG]!, c, now)).toEqual({ original: 4000, price: 4000, hasSizes: true });
  });
});

describe("combos e simples", () => {
  it("combo com escolha de sabores", () => {
    const r = priceLine({ productId: COMBO, quantity: 1, combo: [{ flavorIds: [MARG, CALA] }] }, catalog(), now);
    expect(r.ok && r.unitPriceCents).toBe(6500);
    expect(r.ok && r.details.combo).toEqual([{ label: "Pizza grande", flavors: ["Margherita", "Calabresa"] }]);
  });
  it("combo sem escolha é rejeitado", () => {
    expect(priceLine({ productId: COMBO, quantity: 1 }, catalog(), now).ok).toBe(false);
  });
  it("bebida", () => {
    const r = priceLine({ productId: SODA, quantity: 3 }, catalog(), now);
    expect(r.ok && r.totalCents).toBe(2400);
  });
  it("combineHalf", () => {
    expect(combineHalf([3000, 4001], "average")).toBe(3501);
    expect(combineHalf([3000, 4001], "max")).toBe(4001);
  });
});

describe("cupons e totais", () => {
  const base = { code: "X", discountType: "percent" as const, value: 10, minOrderCents: 0, maxDiscountCents: null, categoryIds: [], startsAt: null, endsAt: null, active: true };
  const lines = [{ categoryId: CAT_TRAD, totalCents: 10000 }, { categoryId: CAT_DRINK, totalCents: 1000 }];
  it("percentual", () => expect(evaluateCoupon(base, { lines, deliveryFeeCents: 500, now })).toEqual({ ok: true, discountCents: 1100, freeDelivery: false }));
  it("percentual limitado por categoria e teto", () => {
    expect(evaluateCoupon({ ...base, categoryIds: [CAT_DRINK] }, { lines, deliveryFeeCents: 0, now })).toMatchObject({ discountCents: 100 });
    expect(evaluateCoupon({ ...base, maxDiscountCents: 300 }, { lines, deliveryFeeCents: 0, now })).toMatchObject({ discountCents: 300 });
  });
  it("valor fixo não excede subtotal elegível", () => {
    expect(evaluateCoupon({ ...base, discountType: "fixed", value: 50000 }, { lines, deliveryFeeCents: 0, now })).toMatchObject({ discountCents: 11000 });
  });
  it("frete grátis", () => {
    expect(evaluateCoupon({ ...base, discountType: "free_delivery" }, { lines, deliveryFeeCents: 700, now })).toEqual({ ok: true, discountCents: 700, freeDelivery: true });
    expect(evaluateCoupon({ ...base, discountType: "free_delivery" }, { lines, deliveryFeeCents: 0, now }).ok).toBe(false);
  });
  it("mínimo, validade e inativo", () => {
    expect(evaluateCoupon({ ...base, minOrderCents: 20000 }, { lines, deliveryFeeCents: 0, now }).ok).toBe(false);
    expect(evaluateCoupon({ ...base, endsAt: "2025-01-01" }, { lines, deliveryFeeCents: 0, now }).ok).toBe(false);
    expect(evaluateCoupon({ ...base, startsAt: "2027-01-01" }, { lines, deliveryFeeCents: 0, now }).ok).toBe(false);
    expect(evaluateCoupon({ ...base, active: false }, { lines, deliveryFeeCents: 0, now }).ok).toBe(false);
  });
  it("total nunca negativo", () => {
    expect(computeTotal({ subtotalCents: 1000, deliveryFeeCents: 500, discountCents: 99999 })).toEqual({ discountCents: 1500, totalCents: 0 });
    expect(computeTotal({ subtotalCents: 1000, deliveryFeeCents: 500, discountCents: -50 })).toEqual({ discountCents: 0, totalCents: 1500 });
  });
});
