"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Minus, Plus, Search, ShoppingBag, AlertCircle } from "lucide-react";
import { priceLine, bestPromotionPrice, optionPrice, type LineConfig, type PricingCatalog, type CatalogGroup } from "@/lib/pricing/engine";
import { cart, useCartHydrated } from "@/lib/cart/store";
import { lineSummary } from "@/lib/pricing/summary";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { cn, formatMoney, searchText } from "@/lib/utils";

type Props = {
  productId: string;
  slug: string;
  imageUrl: string | null;
  catalog: PricingCatalog;
  storeOpen: boolean;
};

const MAX_NOTES = 200;

export function QuantityStepper({ value, onChange, min = 1, max = 20, size = "md", label = "Quantidade" }: { value: number; onChange: (v: number) => void; min?: number; max?: number; size?: "sm" | "md"; label?: string }) {
  const btn = size === "sm" ? "size-8" : "size-11";
  return (
    <div className="inline-flex items-center rounded-full border border-ink-200 bg-paper p-1" role="group" aria-label={label}>
      <button type="button" className={cn("grid place-items-center rounded-full text-ink-700 transition-colors hover:bg-cream-200 disabled:opacity-30", btn)} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="Diminuir quantidade">
        <Minus className="size-4" />
      </button>
      <span className={cn("min-w-8 text-center font-bold tabular-nums", size === "sm" ? "text-sm" : "text-lg")} aria-live="polite">
        {value}
      </span>
      <button type="button" className={cn("grid place-items-center rounded-full text-ink-700 transition-colors hover:bg-cream-200 disabled:opacity-30", btn)} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="Aumentar quantidade">
        <Plus className="size-4" />
      </button>
    </div>
  );
}

function Step({ n, title, hint, children, id }: { n: number; title: string; hint?: string; children: React.ReactNode; id?: string }) {
  return (
    <fieldset id={id} className="border-t border-ink-200/70 py-7 first:border-t-0 first:pt-0">
      <legend className="sr-only">{title}</legend>
      <div className="mb-4 flex items-baseline gap-3">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ink-900 text-xs font-bold text-cream-50">{n}</span>
        <div>
          <h2 className="font-display text-xl font-semibold text-ink-900">{title}</h2>
          {hint && <p className="text-sm text-ink-500">{hint}</p>}
        </div>
      </div>
      {children}
    </fieldset>
  );
}

function ChoiceCard({ checked, onSelect, type = "radio", name, title, subtitle, right, disabled }: { checked: boolean; onSelect: () => void; type?: "radio" | "checkbox"; name: string; title: string; subtitle?: string; right?: React.ReactNode; disabled?: boolean }) {
  return (
    <label className={cn("flex cursor-pointer items-start gap-3 rounded-2xl border bg-paper px-4 py-3.5 transition-all", checked ? "border-rosso-500 ring-2 ring-rosso-100" : "border-ink-200 hover:border-ink-300", disabled && !checked && "cursor-not-allowed opacity-45")}>
      <input type={type} name={name} checked={checked} onChange={onSelect} disabled={disabled && !checked} className="sr-only" />
      <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center border-2 transition-colors", type === "radio" ? "rounded-full" : "rounded-md", checked ? "border-rosso-500 bg-rosso-500 text-white" : "border-ink-300")}>
        {checked && (type === "radio" ? <span className="size-2 rounded-full bg-white" /> : <Check className="size-3.5" strokeWidth={3} />)}
      </span>
      {/* título e preço na mesma linha; em cartões estreitos o preço desce, sem sobrepor o nome */}
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <span className="font-semibold break-words text-ink-900">{title}</span>
          {right && <span className="text-sm font-semibold whitespace-nowrap text-ink-700 tabular-nums">{right}</span>}
        </span>
        {subtitle && <span className="mt-0.5 block text-xs text-ink-500">{subtitle}</span>}
      </span>
    </label>
  );
}

export function Customizer({ productId, slug, imageUrl, catalog, storeOpen }: Props) {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const hydrated = useCartHydrated();
  const product = catalog.products[productId]!;
  const now = useMemo(() => new Date(), []);
  const sizes = Object.values(catalog.sizes)
    .filter((s) => typeof product.prices[s.id] === "number")
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const groups = product.groupIds.map((g) => catalog.groups[g]).filter((g): g is CatalogGroup => !!g && g.options.length > 0);

  const [sizeId, setSizeId] = useState<string | null>(product.type === "pizza" ? (sizes[sizes.length - 1]?.id ?? null) : null);
  const [halfMode, setHalfMode] = useState(false);
  const [others, setOthers] = useState<string[]>([]);
  const [optionIds, setOptionIds] = useState<string[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [combo, setCombo] = useState<{ flavorIds: string[] }[]>(() => (product.combo?.slots ?? []).map(() => ({ flavorIds: [] })));
  const [flavorSearch, setFlavorSearch] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  // Modo edição: carrega a configuração do item do carrinho
  useEffect(() => {
    if (!hydrated) return;
    const id = params.get("editar");
    const line = id ? cart.get().lines.find((l) => l.id === id && l.config.productId === productId) : null;
    if (!line) return;
    const c = line.config;
    /* eslint-disable react-hooks/set-state-in-effect */
    setEditId(line.id);
    if (c.sizeId) setSizeId(c.sizeId);
    if (c.flavorIds && c.flavorIds.length > 1) {
      setHalfMode(true);
      setOthers(c.flavorIds.filter((f) => f !== productId));
    }
    setOptionIds(c.optionIds ?? []);
    setRemoved(c.removedIngredients ?? []);
    setNotes(c.notes ?? "");
    setQuantity(c.quantity);
    if (c.combo) setCombo(c.combo);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [hydrated, params, productId]);

  const size = sizeId ? catalog.sizes[sizeId] : null;
  const maxFlavors = product.type === "pizza" && product.allowHalf ? (size?.maxFlavors ?? 1) : 1;
  const isHalf = halfMode && maxFlavors > 1;
  const effectiveFlavors = isHalf ? [productId, ...others].slice(0, maxFlavors) : [productId];
  const halfCandidates = Object.values(catalog.products)
    .filter((p) => p.type === "pizza" && p.allowHalf && p.id !== productId && sizeId && typeof p.prices[sizeId] === "number")
    .filter((p) => !flavorSearch || searchText(p.name).includes(searchText(flavorSearch)))
    .sort((a, b) => a.name.localeCompare(b.name));

  const config: LineConfig = {
    productId,
    quantity,
    sizeId,
    flavorIds: product.type === "pizza" ? effectiveFlavors : undefined,
    optionIds,
    removedIngredients: removed.filter((r) => effectiveFlavors.some((f) => catalog.products[f]?.ingredients.includes(r))),
    notes: notes.trim() || undefined,
    combo: product.type === "combo" ? combo : undefined,
  };
  const rawPriced = priceLine(config, catalog, now);
  const priced: typeof rawPriced =
    rawPriced.ok && isHalf && others.length === 0 ? { ok: false, productId, error: "Escolha o outro sabor da pizza meio a meio." } : rawPriced;

  const flavorPrice = (fid: string, sid: string) => {
    const f = catalog.products[fid]!;
    const base = f.prices[sid]!;
    return { base, price: bestPromotionPrice(base, f, catalog.promotions, now, catalog.tz).price };
  };

  const toggleOption = (g: CatalogGroup, oid: string) => {
    setOptionIds((cur) => {
      const inGroup = cur.filter((id) => g.options.some((o) => o.id === id));
      if (g.maxSelect === 1) return [...cur.filter((id) => !inGroup.includes(id)), ...(inGroup.includes(oid) ? [] : [oid])];
      if (cur.includes(oid)) return cur.filter((x) => x !== oid);
      if (g.maxSelect > 0 && inGroup.length >= g.maxSelect) return cur;
      return [...cur, oid];
    });
  };

  const summary = (): string[] => (priced.ok ? lineSummary(priced.details, config.notes, size?.slices) : []);

  const submit = () => {
    setTouched(true);
    if (!priced.ok) {
      toast({ tone: "error", title: "Falta pouco!", description: priced.error });
      return;
    }
    const snapshot = { name: priced.name, slug, imageUrl, unitPriceCents: priced.unitPriceCents, summary: summary() };
    if (editId) {
      cart.replace(editId, priced.config, snapshot);
      toast({ tone: "success", title: "Item atualizado no carrinho" });
      router.push("/carrinho");
    } else {
      cart.add(priced.config, snapshot);
      toast({ tone: "success", title: `${priced.name} adicionado ao carrinho`, description: formatMoney(priced.totalCents), action: { label: "Ver carrinho", href: "/carrinho" } });
      setQuantity(1);
      setNotes("");
    }
  };

  let step = 0;
  const ingredients = Array.from(new Set(effectiveFlavors.flatMap((f) => catalog.products[f]?.ingredients ?? [])));

  return (
    <div className="2xl:grid 2xl:grid-cols-[1fr_21rem] 2xl:gap-8">
      <div>
        {product.type === "pizza" && (
          <Step n={++step} title="Escolha o tamanho" id="tamanho">
            {/* colunas pelo espaço do cartão (não da tela): no computador a coluna é estreita */}
            <div className="@container">
            <div className="grid gap-3 @md:grid-cols-2">
              {sizes.map((s) => {
                const fp = flavorPrice(productId, s.id);
                return (
                  <ChoiceCard
                    key={s.id}
                    name="size"
                    checked={sizeId === s.id}
                    onSelect={() => setSizeId(s.id)}
                    title={s.name}
                    subtitle={[s.slices && `${s.slices} fatias`, s.diameterCm && `${s.diameterCm} cm`, s.maxFlavors > 1 && product.allowHalf && `até ${s.maxFlavors} sabores`].filter(Boolean).join(" · ")}
                    right={
                      <span className="flex flex-col items-end">
                        {fp.price < fp.base && <s className="text-xs font-normal text-ink-400">{formatMoney(fp.base)}</s>}
                        <span className={cn(fp.price < fp.base && "text-rosso-600")}>{formatMoney(fp.price)}</span>
                      </span>
                    }
                  />
                );
              })}
            </div>
            </div>
          </Step>
        )}

        {product.type === "pizza" && product.allowHalf && maxFlavors > 1 && (
          <Step n={++step} title="Sabores" hint={`Este tamanho permite até ${maxFlavors} sabores. ${catalog.halfHalfRule === "max" ? "Meio a meio é cobrado pelo sabor de maior valor." : "Meio a meio é cobrado pela média dos sabores."}`}>
            <div className="mb-4 inline-flex rounded-full border border-ink-200 bg-paper p-1" role="radiogroup" aria-label="Quantidade de sabores">
              {[false, true].map((half) => (
                <button
                  key={String(half)}
                  type="button"
                  role="radio"
                  aria-checked={isHalf === half}
                  onClick={() => setHalfMode(half)}
                  className={cn("rounded-full px-5 py-2 text-sm font-semibold transition-colors", isHalf === half ? "bg-ink-900 text-cream-50" : "text-ink-600 hover:text-ink-900")}
                >
                  {!half ? "Sabor inteiro" : maxFlavors === 2 ? "Meio a meio" : `Até ${maxFlavors} sabores`}
                </button>
              ))}
            </div>
            <HalfPicker
              active={isHalf}
              onActivate={() => setHalfMode(true)}
              mainName={product.name}
              selected={others.slice(0, maxFlavors - 1)}
              max={maxFlavors - 1}
              candidates={halfCandidates.map((p) => ({ id: p.id, name: p.name, price: sizeId ? flavorPrice(p.id, sizeId).price : 0 }))}
              search={flavorSearch}
              setSearch={setFlavorSearch}
              onToggle={(id) =>
                setOthers((cur) => {
                  if (cur.includes(id)) return cur.filter((x) => x !== id);
                  if (maxFlavors - 1 === 1) return [id];
                  if (cur.length >= maxFlavors - 1) return cur;
                  return [...cur, id];
                })
              }
            />
          </Step>
        )}

        {product.type === "combo" &&
          (product.combo?.slots ?? []).map((slot, i) => {
            const options = Object.values(catalog.products)
              .filter((p) => p.type === "pizza" && (slot.categoryIds.length === 0 || slot.categoryIds.includes(p.categoryId)) && typeof p.prices[slot.sizeId] === "number")
              .sort((a, b) => a.name.localeCompare(b.name));
            const picked = combo[i]?.flavorIds ?? [];
            return (
              <Step key={i} n={++step} title={slot.label} hint={slot.maxFlavors > 1 ? `Escolha 1 sabor ou até ${slot.maxFlavors} (meio a meio).` : "Escolha 1 sabor."}>
                <div className="@container">
                <div className="grid gap-2 @md:grid-cols-2">
                  {options.map((p) => {
                    const checked = picked.includes(p.id);
                    return (
                      <ChoiceCard
                        key={p.id}
                        type="checkbox"
                        name={`slot-${i}`}
                        checked={checked}
                        disabled={!checked && picked.length >= slot.maxFlavors && slot.maxFlavors > 1}
                        onSelect={() =>
                          setCombo((cur) =>
                            cur.map((c, j) => {
                              if (j !== i) return c;
                              if (c.flavorIds.includes(p.id)) return { flavorIds: c.flavorIds.filter((x) => x !== p.id) };
                              if (slot.maxFlavors <= 1) return { flavorIds: [p.id] };
                              if (c.flavorIds.length >= slot.maxFlavors) return c;
                              if (c.flavorIds.length >= 1 && !p.allowHalf) return c;
                              return { flavorIds: [...c.flavorIds, p.id] };
                            }),
                          )
                        }
                        title={p.name}
                      />
                    );
                  })}
                </div>
                </div>
              </Step>
            );
          })}

        {groups.map((g) => {
          const selected = optionIds.filter((id) => g.options.some((o) => o.id === id));
          const radio = g.maxSelect === 1;
          return (
            <Step key={g.id} n={++step} title={g.name} hint={g.minSelect > 0 ? `Obrigatório · escolha ${g.minSelect === g.maxSelect ? g.minSelect : `de ${g.minSelect} a ${g.maxSelect}`}` : radio ? "Opcional" : `Opcional · até ${g.maxSelect}`}>
              <div className="@container">
              <div className="grid gap-2 @md:grid-cols-2">
                {radio && g.minSelect === 0 && <ChoiceCard name={`g-${g.id}`} checked={selected.length === 0} onSelect={() => setOptionIds((cur) => cur.filter((id) => !g.options.some((o) => o.id === id)))} title={g.kind === "crust" ? "Sem borda recheada" : "Nenhum"} />}
                {g.options.map((o) => (
                  <ChoiceCard
                    key={o.id}
                    type={radio ? "radio" : "checkbox"}
                    name={`g-${g.id}`}
                    checked={selected.includes(o.id)}
                    disabled={!radio && g.maxSelect > 0 && selected.length >= g.maxSelect}
                    onSelect={() => toggleOption(g, o.id)}
                    title={o.name}
                    right={optionPrice(o, sizeId) > 0 ? `+ ${formatMoney(optionPrice(o, sizeId))}` : undefined}
                  />
                ))}
              </div>
              </div>
            </Step>
          );
        })}

        {product.type === "pizza" && ingredients.length > 0 && (
          <Step n={++step} title="Retirar ingredientes" hint="Toque para remover. Sem custo.">
            <div className="flex flex-wrap gap-2">
              {ingredients.map((ing) => {
                const off = removed.includes(ing);
                return (
                  <button
                    type="button"
                    key={ing}
                    aria-pressed={off}
                    onClick={() => setRemoved((cur) => (off ? cur.filter((x) => x !== ing) : [...cur, ing]))}
                    className={cn("rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors", off ? "border-rosso-200 bg-rosso-50 text-rosso-700 line-through" : "border-ink-200 bg-paper text-ink-700 hover:border-ink-300")}
                  >
                    {off ? "Sem " : ""}
                    {ing}
                  </button>
                );
              })}
            </div>
          </Step>
        )}

        <Step n={++step} title="Observações" hint="Opcional. Ex.: bem passada, cortar em 12 pedaços.">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value.slice(0, MAX_NOTES))} maxLength={MAX_NOTES} placeholder="Alguma preferência?" aria-label="Observações do item" rows={3} />
          <p className="mt-1 text-right text-xs text-ink-400">
            {notes.length}/{MAX_NOTES}
          </p>
        </Step>
      </div>

      {/* Resumo */}
      <aside className="2xl:sticky 2xl:top-24 2xl:self-start" aria-label="Resumo do item">
        <div className="mt-2 hidden rounded-3xl border border-ink-200/70 bg-paper p-6 shadow-soft lg:block">
          <h2 className="font-display text-xl font-semibold text-ink-900">Resumo</h2>
          <p className="mt-1 font-semibold text-ink-800">{priced.ok ? priced.name : product.name}</p>
          <ul className="mt-3 space-y-1.5 text-sm text-ink-600">
            {summary().map((s) => (
              <li key={s} className="flex gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-basil-600" />
                {s}
              </li>
            ))}
          </ul>
          {priced.ok && priced.details.options?.length ? (
            <dl className="mt-4 space-y-1 border-t border-ink-200/70 pt-4 text-sm">
              <div className="flex justify-between text-ink-600">
                <dt>Base</dt>
                <dd className="tabular-nums">{formatMoney(priced.unitPriceCents - priced.details.options.reduce((a, o) => a + o.priceCents, 0))}</dd>
              </div>
              {priced.details.options.map((o) => (
                <div key={o.id} className="flex justify-between text-ink-600">
                  <dt>{o.name}</dt>
                  <dd className="tabular-nums">{o.priceCents > 0 ? `+ ${formatMoney(o.priceCents)}` : "incluso"}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          <div className="mt-5 flex items-center justify-between border-t border-ink-200/70 pt-5">
            <QuantityStepper value={quantity} onChange={setQuantity} max={catalog.maxQuantity} />
            <div className="text-right">
              {priced.ok && priced.originalUnitPriceCents > priced.unitPriceCents && <s className="block text-xs text-ink-400">{formatMoney(priced.originalUnitPriceCents * quantity)}</s>}
              <span className="text-2xl font-bold text-ink-900 tabular-nums">{priced.ok ? formatMoney(priced.totalCents) : "—"}</span>
            </div>
          </div>
          {!priced.ok && touched && (
            <p className="mt-3 flex gap-2 text-sm text-rosso-600" role="alert">
              <AlertCircle className="size-4 shrink-0" /> {priced.error}
            </p>
          )}
          {!priced.ok && !touched && <p className="mt-3 text-sm text-ink-500">{priced.error}</p>}
          <Button size="lg" className="mt-5 w-full" onClick={submit} icon={<ShoppingBag className="size-5" />} disabled={!hydrated}>
            {editId ? "Salvar alterações" : "Adicionar ao carrinho"}
          </Button>
          {!storeOpen && <p className="mt-3 text-center text-xs text-ink-500">A loja está fechada agora; você poderá agendar no checkout, se disponível.</p>}
        </div>

        {/* Barra fixa no celular */}
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-200 bg-paper/97 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-12px_rgb(43_29_22/0.25)] backdrop-blur 2xl:hidden">
          {!priced.ok && (
            <p className="mb-2 text-xs text-ink-500" role="status">
              {priced.error}
            </p>
          )}
          <div className="flex items-center gap-3">
            <QuantityStepper value={quantity} onChange={setQuantity} max={catalog.maxQuantity} size="sm" />
            <Button className="h-12 flex-1 justify-between px-5" onClick={submit} disabled={!hydrated}>
              <span>{editId ? "Salvar" : "Adicionar"}</span>
              <span className="tabular-nums">{priced.ok ? formatMoney(priced.totalCents) : "—"}</span>
            </Button>
          </div>
        </div>
      </aside>
    </div>
  );
}

function HalfPicker({ active, onActivate, mainName, selected, max, candidates, search, setSearch, onToggle }: { active: boolean; onActivate: () => void; mainName: string; selected: string[]; max: number; candidates: { id: string; name: string; price: number }[]; search: string; setSearch: (s: string) => void; onToggle: (id: string) => void }) {
  if (!active)
    return (
      <button type="button" onClick={onActivate} className="w-full rounded-2xl border border-dashed border-ink-300 bg-paper/60 px-4 py-4 text-left text-sm text-ink-600 transition-colors hover:border-rosso-400 hover:text-ink-900">
        <span className="font-semibold text-ink-900">Quer dividir?</span> Monte meio a meio com outro sabor →
      </button>
    );
  return (
    <div className="rounded-2xl border border-ink-200 bg-cream-50 p-4">
      <p className="text-sm text-ink-700">
        <span className="font-semibold">1ª metade:</span> {mainName}
        {selected.length === 0 && <span className="ml-2 text-rosso-600">· escolha {max > 1 ? `até ${max} sabores` : "o outro sabor"} abaixo</span>}
      </p>
      <div className="relative mt-3">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar sabor" className="field-input h-10 pl-9 text-sm" aria-label="Buscar segundo sabor" />
      </div>
      <div className="mt-3 grid max-h-80 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
        {candidates.map((c) => (
          <ChoiceCard key={c.id} type={max > 1 ? "checkbox" : "radio"} name="half" checked={selected.includes(c.id)} onSelect={() => onToggle(c.id)} title={c.name} right={formatMoney(c.price)} disabled={max > 1 && selected.length >= max} />
        ))}
        {candidates.length === 0 && <p className="text-sm text-ink-500">Nenhum sabor encontrado.</p>}
      </div>
    </div>
  );
}
