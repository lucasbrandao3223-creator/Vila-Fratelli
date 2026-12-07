/** Padronização de textos importados (funções puras, testáveis). */
// ───────── Textos importados em "Maiúscula Em Toda Palavra" ─────────
const SMALL = new Set(["de", "do", "da", "dos", "das", "e", "com", "em", "na", "no", "nas", "nos", "ao", "à", "a", "o", "ou", "para", "sem", "c/"]);
/** Marcas e nomes próprios que continuam com maiúscula. */
const KEEP = ["Catupiry", "Nutella", "Suflair", "Sonho de Valsa", "Ninho", "Cheddar", "Cream Cheese", "Kit Kat", "Coca-Cola", "Fanta", "Sprite", "Guaraná", "Romeu", "Julieta"];
export function sentenceItem(item: string) {
  let t = item.trim().toLocaleLowerCase("pt-BR");
  for (const k of KEEP) t = t.replace(new RegExp(`\\b${k.toLocaleLowerCase("pt-BR")}\\b`, "g"), k);
  return t ? t[0]!.toLocaleUpperCase("pt-BR") + t.slice(1) : t;
}
/** "Molho De Tomate, Muçarela, Presunto Picado" → "Molho de tomate, muçarela, presunto picado". */
const TYPOS: [RegExp, string][] = [[/\bContra Fiet\b/g, "Contra Filet"], [/\bRuc[uú]la\b/g, "Rúcula"], [/\bruc[uú]la\b/g, "rúcula"], [/\boregano\b/g, "orégano"], [/\bOregano\b/g, "Orégano"]];
export function normalizeDescription(raw: string) {
  if (!raw) return raw;
  const text = TYPOS.reduce((t, [re, to]) => t.replace(re, to), raw);
  const words = text.split(/\s+/).filter((w) => /^[A-Za-zÀ-ÿ]/.test(w));
  const capitalized = words.filter((w) => /^[A-ZÀ-Ý]/.test(w)).length;
  // item da lista (depois do primeiro) começando com maiúscula sem ser marca: "Molho de tomate, Muçarela, Parmesão"
  const strayCaps = text.split(",").slice(1).some((p) => {
    const item = p.trim();
    return /^[A-ZÀ-Ý]/.test(item) && !KEEP.some((k) => item.startsWith(k));
  });
  if (words.length < 3 || (capitalized / words.length < 0.6 && !strayCaps)) return text; // já está em texto normal
  const parts = text.split(",").map((p, i) => {
    const t = sentenceItem(p);
    if (i === 0 || KEEP.some((k) => t.startsWith(k))) return t;
    return t.charAt(0).toLocaleLowerCase("pt-BR") + t.slice(1);
  });
  return parts.join(", ");
}
/** Nome do produto: mantém as maiúsculas, mas "Frango Com Legumes Na Manteiga" → "Frango com Legumes na Manteiga". */
export function normalizeName(name: string) {
  // parêntese que ficou sem fechar na importação: "Heineken (Long Neck" → "Heineken (Long Neck)"
  const balanced = name.split("(").length > name.split(")").length ? `${name})` : name;
  return balanced
    .split(" ")
    .map((w, i) => (i > 0 && SMALL.has(w.toLocaleLowerCase("pt-BR")) ? w.toLocaleLowerCase("pt-BR") : w))
    .join(" ");
}
export const normalizeIngredient = (i: string) => sentenceItem(i);
