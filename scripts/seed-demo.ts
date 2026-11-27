/**
 * DADOS DE DEMONSTRAÇÃO — apenas para testar a plataforma.
 * Cria tamanhos, sabores, bebidas, combos, bordas, adicionais, um bairro e um cupom de EXEMPLO.
 * Os PREÇOS são fictícios e precisam ser revisados pela pizzaria no painel antes da publicação.
 * O painel exibe um aviso enquanto esses dados estiverem marcados como demonstração.
 *
 * Uso: npm run db:seed:demo   (rode antes `npm run db:seed`)
 */
import { eq, sql } from "drizzle-orm";
import { db, client, schema } from "./_db";

async function main() {
  const cats = Object.fromEntries((await db.select().from(schema.categories)).map((c) => [c.slug, c.id]));
  if (!cats["pizzas-tradicionais"]) throw new Error("Rode `npm run db:seed` primeiro.");
  const existing = await db.select({ n: sql<number>`count(*)::int` }).from(schema.products);
  if (Number(existing[0]?.n) > 0) {
    console.log("• Já existem produtos cadastrados — seed de demonstração ignorado.");
    return;
  }

  const [media, grande] = await db
    .insert(schema.sizes)
    .values([
      { name: "Média", slices: 6, diameterCm: 30, maxFlavors: 1, sortOrder: 1 },
      { name: "Grande", slices: 8, diameterCm: 35, maxFlavors: 2, sortOrder: 2 },
    ])
    .returning();

  const groups = Object.fromEntries((await db.select().from(schema.optionGroups)).map((g) => [g.kind, g.id]));
  await db.insert(schema.options).values([
    { groupId: groups.crust!, name: "Catupiry", priceCents: 900, pricesBySize: { [grande!.id]: 1200 }, sortOrder: 1 },
    { groupId: groups.crust!, name: "Cheddar", priceCents: 900, pricesBySize: { [grande!.id]: 1200 }, sortOrder: 2 },
    { groupId: groups.crust!, name: "Cream cheese", priceCents: 1000, pricesBySize: { [grande!.id]: 1300 }, sortOrder: 3 },
    { groupId: groups.extra!, name: "Bacon", priceCents: 600, sortOrder: 1 },
    { groupId: groups.extra!, name: "Mussarela extra", priceCents: 700, sortOrder: 2 },
    { groupId: groups.extra!, name: "Azeitonas", priceCents: 300, sortOrder: 3 },
    { groupId: groups.extra!, name: "Cebola caramelizada", priceCents: 400, sortOrder: 4 },
    { groupId: groups.extra!, name: "Champignon", priceCents: 500, sortOrder: 5 },
  ]);

  type P = { slug: string; name: string; cat: string; description: string; ingredients: string[]; img?: string; m?: number; g?: number; price?: number; featured?: boolean; isNew?: boolean; allowHalf?: boolean; prep?: number; tags?: string[] };
  const pizzas: P[] = [
    { slug: "mussarela", name: "Mussarela", cat: "pizzas-tradicionais", img: "mussarela", m: 4490, g: 5490, featured: true, description: "A clássica: mussarela derretida, tomate fresco e orégano sobre massa de longa fermentação.", ingredients: ["Molho de tomate", "Mussarela", "Tomate", "Orégano"] },
    { slug: "margherita", name: "Margherita", cat: "pizzas-tradicionais", img: "margherita", m: 4790, g: 5790, featured: true, description: "Molho de tomate, mussarela, manjericão fresco e um fio de azeite.", ingredients: ["Molho de tomate", "Mussarela", "Manjericão", "Azeite"], tags: ["vegetariana"] },
    { slug: "calabresa", name: "Calabresa", cat: "pizzas-tradicionais", img: "calabresa", m: 4690, g: 5690, featured: true, description: "Calabresa fatiada, cebola e azeitonas pretas.", ingredients: ["Molho de tomate", "Mussarela", "Calabresa", "Cebola", "Azeitonas"] },
    { slug: "pepperoni", name: "Pepperoni", cat: "pizzas-tradicionais", img: "pepperoni", m: 5290, g: 6290, isNew: true, description: "Generosas fatias de pepperoni sobre mussarela.", ingredients: ["Molho de tomate", "Mussarela", "Pepperoni"] },
    { slug: "frango-com-catupiry", name: "Frango com Catupiry", cat: "pizzas-tradicionais", img: "frango-catupiry", m: 4990, g: 5990, featured: true, description: "Frango desfiado temperado com catupiry cremoso.", ingredients: ["Molho de tomate", "Mussarela", "Frango desfiado", "Catupiry", "Cebola roxa"] },
    { slug: "portuguesa", name: "Portuguesa", cat: "pizzas-tradicionais", img: "portuguesa", m: 4990, g: 5990, description: "Presunto, ovos, cebola, ervilha e azeitonas.", ingredients: ["Molho de tomate", "Mussarela", "Presunto", "Ovos", "Cebola", "Ervilha", "Azeitonas"] },
    { slug: "quatro-queijos", name: "Quatro Queijos", cat: "pizzas-tradicionais", img: "quatro-queijos", m: 5190, g: 6190, description: "Mussarela, provolone, parmesão e gorgonzola.", ingredients: ["Molho de tomate", "Mussarela", "Provolone", "Parmesão", "Gorgonzola"], tags: ["vegetariana"] },
    { slug: "champignon", name: "Champignon", cat: "pizzas-tradicionais", img: "champignon", m: 4990, g: 5990, description: "Champignon salteado, cebola e mussarela.", ingredients: ["Molho de tomate", "Mussarela", "Champignon", "Cebola"], tags: ["vegetariana"] },
    { slug: "margherita-de-bufala", name: "Margherita de Búfala", cat: "pizzas-especiais", img: "bufala", m: 5990, g: 6990, featured: true, isNew: true, prep: 30, description: "Mussarela de búfala, tomate pelado e manjericão. Simples e perfeita.", ingredients: ["Tomate pelado", "Mussarela de búfala", "Manjericão", "Azeite"], tags: ["vegetariana"] },
    { slug: "rucula-com-tomate-seco", name: "Rúcula com Tomate Seco", cat: "pizzas-especiais", img: "rucula-tomate-seco", m: 5790, g: 6790, description: "Rúcula fresca, tomate seco e lascas de parmesão.", ingredients: ["Molho de tomate", "Mussarela", "Rúcula", "Tomate seco", "Parmesão"], tags: ["vegetariana"] },
    { slug: "espinafre-com-ricota", name: "Espinafre com Ricota", cat: "pizzas-especiais", img: "espinafre-ricota", m: 5590, g: 6590, description: "Espinafre refogado no alho com ricota fresca.", ingredients: ["Molho de tomate", "Mussarela", "Espinafre", "Ricota", "Alho"], tags: ["vegetariana"] },
    { slug: "vegetariana", name: "Vegetariana", cat: "pizzas-especiais", img: "vegetariana", m: 5490, g: 6490, description: "Pimentões, cebola, azeitonas e tomate.", ingredients: ["Molho de tomate", "Mussarela", "Pimentão", "Cebola", "Azeitonas", "Tomate"], tags: ["vegetariana"] },
    { slug: "especial-da-casa", name: "Especial da Casa", cat: "pizzas-especiais", img: "especial-da-casa", m: 6290, g: 7290, allowHalf: false, prep: 35, description: "Receita da casa servida inteira, sem meio a meio.", ingredients: ["Molho de tomate", "Mussarela", "Tomate cereja", "Azeitonas", "Manjericão"] },
    { slug: "chocolate-ao-leite", name: "Chocolate ao Leite", cat: "pizzas-doces", m: 4290, g: 5290, description: "Chocolate ao leite cremoso com granulado.", ingredients: ["Chocolate ao leite", "Granulado"] },
    { slug: "chocolate-com-morango", name: "Chocolate com Morango", cat: "pizzas-doces", m: 4790, g: 5790, description: "Chocolate ao leite e morangos frescos.", ingredients: ["Chocolate ao leite", "Morangos"] },
    { slug: "banana-com-canela", name: "Banana com Canela", cat: "pizzas-doces", m: 3990, g: 4990, description: "Banana, açúcar, canela e leite condensado.", ingredients: ["Banana", "Canela", "Açúcar", "Leite condensado"] },
    { slug: "romeu-e-julieta", name: "Romeu e Julieta", cat: "pizzas-doces", m: 4290, g: 5290, description: "Goiabada cremosa com queijo.", ingredients: ["Goiabada", "Mussarela"] },
  ];
  const simples: P[] = [
    { slug: "refrigerante-lata", name: "Refrigerante lata 350 ml", cat: "bebidas", img: "refrigerante", price: 700, description: "Consulte os sabores disponíveis.", ingredients: [] },
    { slug: "refrigerante-2-litros", name: "Refrigerante 2 litros", cat: "bebidas", img: "refrigerante", price: 1500, description: "Consulte os sabores disponíveis.", ingredients: [] },
    { slug: "suco-de-laranja", name: "Suco de laranja 500 ml", cat: "bebidas", img: "suco-laranja", price: 1200, description: "Natural, feito na hora.", ingredients: [] },
    { slug: "limonada", name: "Limonada 500 ml", cat: "bebidas", img: "limonada", price: 1100, description: "Limão espremido na hora.", ingredients: [] },
    { slug: "agua-mineral", name: "Água mineral 500 ml", cat: "bebidas", img: "agua", price: 500, description: "Com ou sem gás.", ingredients: [] },
  ];

  const insertedIds: Record<string, string> = {};
  let order = 0;
  for (const p of [...pizzas, ...simples]) {
    const isPizza = p.m !== undefined;
    const [row] = await db
      .insert(schema.products)
      .values({
        slug: p.slug,
        name: p.name,
        description: p.description,
        ingredients: p.ingredients,
        categoryId: cats[p.cat]!,
        type: isPizza ? "pizza" : "simple",
        basePriceCents: isPizza ? null : p.price!,
        imageUrl: p.img ? `/images/menu/${p.img}.webp` : null,
        imageAlt: p.img ? `${p.name} — imagem ilustrativa` : null,
        prepTimeMinutes: p.prep ?? (isPizza ? 25 : null),
        featured: !!p.featured,
        isNew: !!p.isNew,
        allowHalf: p.allowHalf ?? true,
        tags: p.tags ?? [],
        sortOrder: order++,
      })
      .returning();
    insertedIds[p.slug] = row!.id;
    if (isPizza) {
      await db.insert(schema.productPrices).values([
        { productId: row!.id, sizeId: media!.id, priceCents: p.m! },
        { productId: row!.id, sizeId: grande!.id, priceCents: p.g! },
      ]);
      await db.insert(schema.productOptionGroups).values([
        { productId: row!.id, groupId: groups.crust! },
        { productId: row!.id, groupId: groups.extra! },
      ]);
    }
  }

  const savory = [cats["pizzas-tradicionais"]!, cats["pizzas-especiais"]!];
  await db.insert(schema.products).values([
    {
      slug: "combo-casal",
      name: "Combo Casal",
      description: "1 pizza grande (até 2 sabores tradicionais) + 1 refrigerante 2 litros.",
      categoryId: cats.combos!,
      type: "combo",
      basePriceCents: 6990,
      imageUrl: "/images/menu/combo-casal.webp",
      imageAlt: "Pizza e bebida — imagem ilustrativa",
      featured: true,
      comboConfig: { slots: [{ label: "Pizza grande", sizeId: grande!.id, categoryIds: [cats["pizzas-tradicionais"]!], maxFlavors: 2 }], includes: ["Refrigerante 2 litros"] },
      sortOrder: order++,
    },
    {
      slug: "combo-familia",
      name: "Combo Família",
      description: "2 pizzas grandes (tradicionais ou especiais, até 2 sabores cada) + 1 refrigerante 2 litros.",
      categoryId: cats.combos!,
      type: "combo",
      basePriceCents: 12990,
      imageUrl: "/images/menu/combo-familia.webp",
      imageAlt: "Pizzas para compartilhar — imagem ilustrativa",
      comboConfig: {
        slots: [
          { label: "1ª pizza grande", sizeId: grande!.id, categoryIds: savory, maxFlavors: 2 },
          { label: "2ª pizza grande", sizeId: grande!.id, categoryIds: savory, maxFlavors: 2 },
        ],
        includes: ["Refrigerante 2 litros"],
      },
      sortOrder: order++,
    },
  ]);

  await db.insert(schema.neighborhoods).values([
    { name: "Bairro Exemplo A", feeCents: 500, minOrderCents: 3000, etaMinMinutes: 35, etaMaxMinutes: 50 },
    { name: "Bairro Exemplo B", feeCents: 800, minOrderCents: 4000, etaMinMinutes: 45, etaMaxMinutes: 60 },
  ]);
  await db.insert(schema.coupons).values({ code: "BEMVINDO10", description: "10% na primeira compra (exemplo)", discountType: "percent", value: 10, firstOrderOnly: true, maxDiscountCents: 2000, maxUsesPerCustomer: 1 });
  await db.insert(schema.promotions).values({
    name: "Terça das especiais (exemplo)",
    description: "15% de desconto nas pizzas especiais às terças-feiras.",
    discountType: "percent",
    value: 15,
    scope: "category",
    categoryIds: [cats["pizzas-especiais"]!],
    daysOfWeek: [2],
    imageUrl: "/images/promo-queijo.webp",
  });
  await db.insert(schema.loyaltyRewards).values([
    { name: "R$ 10 de desconto", description: "Use 100 pontos para ganhar R$ 10 em qualquer pedido.", pointsCost: 100, rewardType: "discount_fixed", valueCents: 1000 },
    { name: "Entrega grátis", description: "Troque 60 pontos pela taxa de entrega.", pointsCost: 60, rewardType: "free_delivery", valueCents: 0 },
  ]);

  const [row] = await db.select().from(schema.settings).where(eq(schema.settings.id, 1));
  const data = (row?.data ?? {}) as Record<string, Record<string, unknown>>;
  await db
    .update(schema.settings)
    .set({
      data: {
        ...data,
        meta: { ...(data.meta ?? {}), demoData: true },
        payments: { ...(data.payments ?? {}), cashEnabled: true, cardOnDeliveryEnabled: true },
        loyalty: { ...(data.loyalty ?? {}), enabled: true, pointsPerReal: 1, expireDays: 180 },
      },
    })
    .where(eq(schema.settings.id, 1));

  console.log(`✔ Dados de demonstração criados (${Object.keys(insertedIds).length + 2} produtos). Revise os preços no painel.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => client.end());
