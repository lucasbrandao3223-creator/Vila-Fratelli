"use server";
import { z } from "zod";
import { getCatalog } from "@/lib/services/catalog";
import { priceLine, type LineConfig } from "@/lib/pricing/engine";
import { lineSummary } from "@/lib/pricing/summary";
import { lineConfigSchema } from "@/lib/validation/schemas";

/** Reprecifica itens de um pedido anterior com o cardápio ATUAL (preços e disponibilidade de hoje). */
export async function prepareReorder(configs: unknown[]) {
  const parsed = z.array(z.unknown()).max(50).safeParse(configs);
  if (!parsed.success) return { lines: [], unavailable: 0 };
  const catalog = await getCatalog();
  const now = new Date();
  const lines: { config: LineConfig; snapshot: { name: string; slug: string; imageUrl: string | null; unitPriceCents: number; summary: string[] } }[] = [];
  let unavailable = 0;
  for (const raw of parsed.data) {
    const c = lineConfigSchema.safeParse(raw);
    if (!c.success) {
      unavailable++;
      continue;
    }
    const p = priceLine(c.data, catalog.pricing, now);
    const prod = catalog.products.find((x) => x.id === c.data.productId);
    if (!p.ok || !prod) {
      unavailable++;
      continue;
    }
    const size = p.config.sizeId ? catalog.pricing.sizes[p.config.sizeId] : null;
    lines.push({ config: p.config, snapshot: { name: p.name, slug: prod.slug, imageUrl: prod.imageUrl, unitPriceCents: p.unitPriceCents, summary: lineSummary(p.details, p.config.notes, size?.slices) } });
  }
  return { lines, unavailable };
}
