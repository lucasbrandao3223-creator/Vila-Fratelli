"use client";
import { NeighborhoodPicker } from "./neighborhood-picker";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { AlertCircle, Pencil, ShoppingBag, Tag, Trash2, Check, X } from "lucide-react";
import { cart, useCart, useCartHydrated } from "@/lib/cart/store";
import { useQuote } from "@/lib/cart/use-quote";
import type { MenuProduct } from "@/lib/services/catalog";
import { QuantityStepper } from "./customizer";
import { TotalsList } from "./order-summary";
import { ProductCard } from "./product-card";
import { PizzaPlaceholder } from "./pizza-placeholder";
import { Button, LinkButton } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm";
import { Alert, EmptyState } from "@/components/ui/misc";
import { cn, formatMoney } from "@/lib/utils";

export function CouponBox({ code, status }: { code?: string; status: { ok: boolean; error?: string; description?: string | null } | null }) {
  const [value, setValue] = useState("");
  if (code)
    return (
      <div className={cn("flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-sm", status?.ok === false ? "border-rosso-200 bg-rosso-50" : "border-basil-600/25 bg-basil-50")}>
        <div className="flex gap-2">
          {status?.ok === false ? <AlertCircle className="mt-0.5 size-4 shrink-0 text-rosso-600" /> : <Check className="mt-0.5 size-4 shrink-0 text-basil-600" />}
          <div>
            <p className="font-semibold text-ink-900">Cupom {code}</p>
            <p className={status?.ok === false ? "text-rosso-700" : "text-basil-700"}>{status ? (status.ok ? status.description || "Aplicado!" : status.error) : "Validando…"}</p>
          </div>
        </div>
        <button className="rounded-full p-1 text-ink-500 hover:bg-white/60" onClick={() => cart.setMeta({ couponCode: undefined })} aria-label="Remover cupom">
          <X className="size-4" />
        </button>
      </div>
    );
  // Sem <form>: este campo aparece dentro do formulário do checkout (formulários aninhados são inválidos)
  const apply = () => {
    const c = value.trim().toUpperCase();
    if (c) cart.setMeta({ couponCode: c });
    setValue("");
  };
  return (
    <div className="flex gap-2">
      <div className="relative flex-1">
        <Tag className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              apply();
            }
          }}
          maxLength={40}
          placeholder="Cupom de desconto"
          className="field-input h-11 pl-9 uppercase placeholder:normal-case"
          aria-label="Código do cupom"
        />
      </div>
      <Button type="button" variant="secondary" disabled={!value.trim()} onClick={apply}>
        Aplicar
      </Button>
    </div>
  );
}

export function CartView({ neighborhoods, deliveryEnabled, pickupEnabled, upsell, whatsapp, openDeliveryFeeCents = null }: { neighborhoods: { id: string; name: string; feeCents: number; eta?: string | null }[]; deliveryEnabled: boolean; pickupEnabled: boolean; upsell: MenuProduct[]; whatsapp?: string; openDeliveryFeeCents?: number | null }) {
  const state = useCart();
  const hydrated = useCartHydrated();
  const fulfillment = state.fulfillment ?? (deliveryEnabled ? "delivery" : "pickup");
  const { quote, loading, error } = useQuote({ ...state, fulfillment }, hydrated && state.lines.length > 0);

  if (!hydrated)
    return (
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_24rem]">
        <div className="space-y-4">{[1, 2].map((i) => <div key={i} className="skeleton h-32" />)}</div>
        <div className="skeleton h-80" />
      </div>
    );

  if (state.lines.length === 0)
    return (
      <EmptyState
        className="mt-8"
        icon={<ShoppingBag className="size-7" />}
        title="Seu carrinho está vazio"
        description="Que tal começar por uma das nossas pizzas? Você pode montar meio a meio e escolher borda recheada."
        action={<LinkButton href="/cardapio">Ver cardápio</LinkButton>}
      />
    );

  const lineErrors = quote?.lines.map((l) => (l.ok ? null : l.error)) ?? [];
  const blocking = (quote?.errors.length ?? 0) > 0 || lineErrors.some(Boolean);
  const inCart = new Set(state.lines.map((l) => l.config.productId));

  return (
    <>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_24rem] lg:items-start">
        <section aria-label="Itens do carrinho">
          <ul className="divide-y divide-ink-200/70 rounded-3xl border border-ink-200/70 bg-paper">
            {state.lines.map((l, i) => {
              const priced = quote?.lines[i];
              const err = lineErrors[i];
              const unit = priced?.ok ? priced.unitPriceCents : l.snapshot.unitPriceCents;
              return (
                <li key={l.id} className="flex gap-4 p-4 sm:p-5">
                  <div className="relative size-20 shrink-0 overflow-hidden rounded-2xl bg-cream-200 sm:size-24">
                    {l.snapshot.imageUrl ? <Image src={l.snapshot.imageUrl} alt={l.snapshot.name} fill sizes="96px" className="object-cover" /> : <PizzaPlaceholder name="" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="font-display text-lg leading-snug font-semibold text-ink-900">{priced?.ok ? priced.name : l.snapshot.name}</h2>
                      <p className="shrink-0 font-bold text-ink-900 tabular-nums">{formatMoney(unit * l.config.quantity)}</p>
                    </div>
                    {l.snapshot.summary.length > 0 && <p className="mt-1 text-sm leading-relaxed text-ink-500">{l.snapshot.summary.join(" · ")}</p>}
                    {l.config.quantity > 1 && <p className="mt-0.5 text-xs text-ink-400">{formatMoney(unit)} cada</p>}
                    {err && (
                      <p className="mt-2 flex items-start gap-1.5 text-sm text-rosso-600" role="alert">
                        <AlertCircle className="mt-0.5 size-4 shrink-0" /> {err}
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <QuantityStepper size="sm" value={l.config.quantity} onChange={(q) => cart.setQuantity(l.id, q)} max={20} label={`Quantidade de ${l.snapshot.name}`} />
                      <Link href={`/cardapio/${l.snapshot.slug}?editar=${l.id}`} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-ink-700 hover:bg-cream-200">
                        <Pencil className="size-3.5" /> Editar
                      </Link>
                      <ConfirmButton variant="ghost" size="sm" title="Remover item?" description={`${l.snapshot.name} será removido do carrinho.`} confirmLabel="Remover" onConfirm={() => cart.remove(l.id)} className="text-ink-600">
                        <Trash2 className="size-3.5" /> Remover
                      </ConfirmButton>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 flex justify-between">
            <LinkButton href="/cardapio" variant="ghost" size="sm">
              + Adicionar mais itens
            </LinkButton>
            <ConfirmButton variant="ghost" size="sm" title="Esvaziar carrinho?" description="Todos os itens serão removidos." confirmLabel="Esvaziar" onConfirm={() => cart.clear()} className="text-ink-500">
              Esvaziar carrinho
            </ConfirmButton>
          </div>
        </section>

        <aside className="space-y-4 rounded-3xl border border-ink-200/70 bg-paper p-6 shadow-soft lg:sticky lg:top-24" aria-label="Resumo do pedido">
          <h2 className="font-display text-xl font-semibold text-ink-900">Resumo</h2>
          {deliveryEnabled && pickupEnabled && (
            <div className="grid grid-cols-2 rounded-full border border-ink-200 p-1" role="radiogroup" aria-label="Forma de recebimento">
              {(["delivery", "pickup"] as const).map((f) => (
                <button key={f} role="radio" aria-checked={fulfillment === f} onClick={() => cart.setMeta({ fulfillment: f })} className={cn("rounded-full py-2 text-sm font-semibold transition-colors", fulfillment === f ? "bg-ink-900 text-cream-50" : "text-ink-600")}>
                  {f === "delivery" ? "Entrega" : "Retirada"}
                </button>
              ))}
            </div>
          )}
          {fulfillment === "delivery" &&
            (neighborhoods.length ? (
              <div className="text-sm">
                <label htmlFor="cart-bairro" className="font-semibold text-ink-800">
                  Bairro para entrega
                </label>
                <NeighborhoodPicker
                  id="cart-bairro"
                  className="mt-1.5"
                  neighborhoods={neighborhoods}
                  value={state.neighborhoodId}
                  onChange={(id) => cart.setMeta({ neighborhoodId: id })}
                  whatsapp={whatsapp}
                  pickupEnabled={pickupEnabled}
                />
              </div>
            ) : (
              <p className="rounded-2xl bg-cream-100 p-3 text-sm text-ink-700">
                Você informa o endereço e o bairro na finalização.{" "}
                {openDeliveryFeeCents == null ? "A taxa de entrega é confirmada pela pizzaria por telefone ou WhatsApp." : `Taxa de entrega: ${formatMoney(openDeliveryFeeCents)}.`}
              </p>
            ))}
          <CouponBox code={state.couponCode} status={quote?.coupon ?? null} />
          <TotalsList quote={quote} loading={loading} fulfillment={fulfillment} />
          {error && <Alert tone="error">{error}</Alert>}
          {quote?.errors.map((e) => (
            <Alert key={e} tone="warning">
              {e}
            </Alert>
          ))}
          <LinkButton href="/checkout" size="lg" className={cn("w-full", (blocking || !quote) && "pointer-events-none opacity-50")} aria-disabled={blocking || !quote}>
            Finalizar pedido
          </LinkButton>
          <p className="text-center text-xs text-ink-500">Valores calculados com os preços atuais do cardápio.</p>
        </aside>
      </div>

      {upsell.filter((p) => !inCart.has(p.id)).length > 0 && (
        <section className="mt-16">
          <h2 className="mb-6 text-2xl font-semibold text-ink-900">Que tal uma bebida?</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {upsell
              .filter((p) => !inCart.has(p.id))
              .map((p) => (
                <ProductCard key={p.id} p={p} />
              ))}
          </div>
        </section>
      )}
    </>
  );
}
