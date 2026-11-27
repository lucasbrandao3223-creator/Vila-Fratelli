import type { LineDetails } from "./engine";

export function lineSummary(d: LineDetails, notes?: string | null, slices?: number | null) {
  const out: string[] = [];
  if (d.sizeName) out.push(`Tamanho ${d.sizeName}${slices ? ` · ${slices} fatias` : ""}`);
  if (d.flavors && d.flavors.length > 1) out.push(`Meio a meio: ${d.flavors.map((f) => f.name).join(" / ")}`);
  for (const c of d.combo ?? []) out.push(`${c.label}: ${c.flavors.join(" / ")}`);
  for (const o of d.options ?? []) out.push(`${o.group}: ${o.name}`);
  if (d.removedIngredients?.length) out.push(`Sem ${d.removedIngredients.join(", ").toLowerCase()}`);
  if (notes) out.push(`Obs.: ${notes}`);
  return out;
}
