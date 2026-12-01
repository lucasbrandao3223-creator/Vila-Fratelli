"use client";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, SlidersHorizontal, X } from "lucide-react";
import type { MenuCategory, MenuProduct } from "@/lib/services/catalog";
import { ProductCard } from "./product-card";
import { EmptyState } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { cn, formatMoney, normalizeText } from "@/lib/utils";

const SORTS = [
  { value: "popularidade", label: "Mais populares" },
  { value: "mais-vendidos", label: "Mais vendidos" },
  { value: "novidades", label: "Novidades" },
  { value: "menor-preco", label: "Menor preço" },
  { value: "maior-preco", label: "Maior preço" },
] as const;
type Sort = (typeof SORTS)[number]["value"];

export function MenuBrowser({ products, categories, initial }: { products: MenuProduct[]; categories: MenuCategory[]; initial: { q?: string; categoria?: string; ordenar?: string; ate?: string } }) {
  const priceOf = (p: MenuProduct) => p.price?.price ?? 0;
  const maxPrice = Math.max(1000, ...products.map(priceOf));
  const ceil = Math.ceil(maxPrice / 1000) * 1000;

  const [q, setQ] = useState(initial.q ?? "");
  const [cat, setCat] = useState(initial.categoria ?? "todos");
  const [sort, setSort] = useState<Sort>((SORTS.find((s) => s.value === initial.ordenar)?.value ?? "popularidade") as Sort);
  const [limit, setLimit] = useState(() => {
    const v = Number(initial.ate);
    return Number.isFinite(v) && v > 0 ? Math.min(ceil, v * 100) : ceil;
  });
  const [showFilters, setShowFilters] = useState(false);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const dq = useDeferredValue(q);
  const searchRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  // Mantém a URL sincronizada (filtros compartilháveis, sem recarregar a página)
  useEffect(() => {
    const sp = new URLSearchParams();
    if (q.trim()) sp.set("q", q.trim());
    if (cat !== "todos") sp.set("categoria", cat);
    if (sort !== "popularidade") sp.set("ordenar", sort);
    if (limit < ceil) sp.set("ate", String(Math.round(limit / 100)));
    const qs = sp.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [q, cat, sort, limit, ceil]);

  useEffect(() => {
    const close = (e: MouseEvent) => !searchRef.current?.contains(e.target as Node) && setSuggestOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const matches = (p: MenuProduct, term: string) => {
    if (!term) return true;
    const t = normalizeText(term);
    return normalizeText(`${p.name} ${p.description} ${p.ingredients.join(" ")} ${p.categoryName} ${p.tags.join(" ")}`).includes(t);
  };

  const filtered = useMemo(() => {
    let list = products.filter((p) => matches(p, dq) && priceOf(p) <= limit);
    if (cat === "promocoes") list = list.filter((p) => p.price && p.price.price < p.price.original);
    else if (cat !== "todos") list = list.filter((p) => p.categorySlug === cat);
    const by: Record<Sort, (a: MenuProduct, b: MenuProduct) => number> = {
      popularidade: (a, b) => b.popularity - a.popularity,
      "mais-vendidos": (a, b) => b.soldCount - a.soldCount || b.popularity - a.popularity,
      novidades: (a, b) => Number(b.isNew) - Number(a.isNew) || b.createdAt.localeCompare(a.createdAt),
      "menor-preco": (a, b) => priceOf(a) - priceOf(b),
      "maior-preco": (a, b) => priceOf(b) - priceOf(a),
    };
    return [...list].sort(by[sort]);
  }, [products, dq, cat, sort, limit]);

  const suggestions = useMemo(() => (q.trim().length >= 2 ? products.filter((p) => matches(p, q)).slice(0, 6) : []), [q, products]);
  const promoCount = products.filter((p) => p.price && p.price.price < p.price.original).length;
  const chips = [{ slug: "todos", name: "Todos" }, ...categories, ...(promoCount ? [{ slug: "promocoes", name: "Promoções" }] : [])];

  const grouped = cat === "todos" && !dq && sort === "popularidade" && limit >= ceil;
  // Página leve: na visão geral, uma prévia de cada categoria; nas listas, itens aos poucos
  const PREVIEW_FIRST = 8;
  const PREVIEW = 4;
  const PAGE = 24;
  const [shown, setShown] = useState(PAGE);
  useEffect(() => setShown(PAGE), [cat, dq, sort, limit]); // eslint-disable-line react-hooks/set-state-in-effect
  const openCategory = (slug: string) => {
    setCat(slug);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const reset = () => {
    setQ("");
    setCat("todos");
    setSort("popularidade");
    setLimit(ceil);
  };

  return (
    <div>
      <div className="sticky top-[4.5rem] z-30 -mx-4 border-b border-ink-200/60 bg-cream-50/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-b-2xl sm:px-0">
        <div className="flex gap-2">
          <div ref={searchRef} className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-400" />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setSuggestOpen(true);
                setActiveSuggestion(-1);
              }}
              onFocus={() => setSuggestOpen(true)}
              onKeyDown={(e) => {
                if (!suggestions.length) return;
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActiveSuggestion((i) => Math.min(suggestions.length - 1, i + 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActiveSuggestion((i) => Math.max(-1, i - 1));
                } else if (e.key === "Enter" && activeSuggestion >= 0) {
                  e.preventDefault();
                  router.push(`/cardapio/${suggestions[activeSuggestion]!.slug}`);
                } else if (e.key === "Escape") setSuggestOpen(false);
              }}
              placeholder="Buscar sabor, ingrediente…"
              aria-label="Buscar no cardápio"
              role="combobox"
              aria-expanded={suggestOpen && suggestions.length > 0}
              aria-controls="sugestoes"
              aria-autocomplete="list"
              className="field-input h-12 rounded-full pl-12"
            />
            {suggestOpen && suggestions.length > 0 && (
              <ul id="sugestoes" role="listbox" className="absolute inset-x-0 top-14 z-40 overflow-hidden rounded-2xl border border-ink-200 bg-paper py-1 shadow-lift">
                {suggestions.map((s, i) => (
                  <li key={s.id} role="option" aria-selected={i === activeSuggestion}>
                    <Link href={`/cardapio/${s.slug}`} className={cn("flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-cream-100", i === activeSuggestion && "bg-cream-100")}>
                      <span>
                        <span className="font-semibold text-ink-900">{s.name}</span>
                        <span className="ml-2 text-ink-500">{s.categoryName}</span>
                      </span>
                      {s.price && <span className="text-ink-600 tabular-nums">{formatMoney(s.price.price)}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Button variant="secondary" className="h-12 shrink-0 px-4" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters} aria-controls="filtros" aria-label="Filtros e ordenação" icon={<SlidersHorizontal className="size-4" />}>
            <span className="hidden sm:inline">Filtros</span>
          </Button>
        </div>
        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="tablist" aria-label="Categorias">
          {chips.map((c) => (
            <button
              key={c.slug}
              role="tab"
              aria-selected={cat === c.slug}
              onClick={() => setCat(c.slug)}
              className={cn(
                "shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
                cat === c.slug ? "border-rosso-500 bg-rosso-500 text-white" : "border-ink-200 bg-paper text-ink-700 hover:border-ink-300",
              )}
            >
              {c.name}
            </button>
          ))}
        </div>
        <div id="filtros" hidden={!showFilters} className="mt-3 grid gap-4 rounded-2xl border border-ink-200 bg-paper p-4 sm:grid-cols-2">
          <label className="text-sm">
            <span className="font-semibold text-ink-800">Ordenar por</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="field-input mt-1.5">
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="flex justify-between font-semibold text-ink-800">
              Preço até <span className="text-rosso-600 tabular-nums">{formatMoney(limit)}</span>
            </span>
            <input type="range" min={500} max={ceil} step={500} value={limit} onChange={(e) => setLimit(Number(e.target.value))} className="mt-4 w-full accent-rosso-500" aria-label="Preço máximo" />
          </label>
        </div>
      </div>

      <p className="mt-6 text-sm text-ink-500" aria-live="polite">
        {filtered.length} {filtered.length === 1 ? "item encontrado" : "itens encontrados"}
        {(q || cat !== "todos" || limit < ceil || sort !== "popularidade") && (
          <button onClick={reset} className="ml-3 inline-flex items-center gap-1 font-semibold text-rosso-600 hover:underline">
            <X className="size-3.5" /> Limpar filtros
          </button>
        )}
      </p>

      {filtered.length === 0 ? (
        <EmptyState className="mt-6" icon={<Search className="size-7" />} title="Nenhum item encontrado" description="Tente outro termo ou remova alguns filtros." action={<Button variant="secondary" onClick={reset}>Ver todo o cardápio</Button>} />
      ) : grouped ? (
        categories.map((c, ci) => {
          const all = filtered.filter((p) => p.categoryId === c.id);
          if (!all.length) return null;
          const items = all.slice(0, ci === 0 ? PREVIEW_FIRST : PREVIEW);
          return (
            <section key={c.id} id={c.slug} className="mt-10 scroll-mt-48">
              <div className="mb-5 flex items-baseline justify-between gap-4 border-b border-ink-200/70 pb-3">
                <h2 className="text-2xl font-semibold text-ink-900 sm:text-3xl">{c.name}</h2>
                {c.description && <p className="hidden text-sm text-ink-500 sm:block">{c.description}</p>}
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {items.map((p, i) => (
                  <ProductCard key={p.id} p={p} priority={i < 2 && c === categories[0]} />
                ))}
              </div>
              {all.length > items.length && (
                <div className="mt-5 text-center">
                  <Button variant="secondary" onClick={() => openCategory(c.slug)}>
                    Ver todos os {all.length} de {c.name}
                  </Button>
                </div>
              )}
            </section>
          );
        })
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.slice(0, shown).map((p) => (
            <ProductCard key={p.id} p={p} showCategory={cat === "todos" || cat === "promocoes"} />
          ))}
          {filtered.length > shown && (
            <div className="text-center sm:col-span-2 lg:col-span-3 xl:col-span-4">
              <Button variant="secondary" onClick={() => setShown((n) => n + PAGE)}>
                Mostrar mais ({filtered.length - shown} restantes)
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
