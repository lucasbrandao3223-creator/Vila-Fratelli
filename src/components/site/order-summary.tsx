"use client";
import type { ClientQuote } from "@/lib/cart/use-quote";
import { cn, formatMoney } from "@/lib/utils";

export function TotalsList({ quote, loading, fulfillment }: { quote: ClientQuote | null; loading: boolean; fulfillment?: "delivery" | "pickup" }) {
  if (!quote) return <div className="space-y-2">{[1, 2, 3].map((i) => <div key={i} className="skeleton h-5" />)}</div>;
  return (
    <dl className={cn("space-y-2 text-sm transition-opacity", loading && "opacity-60")}>
      <div className="flex justify-between text-ink-700">
        <dt>Subtotal</dt>
        <dd className="tabular-nums">{formatMoney(quote.subtotalCents)}</dd>
      </div>
      <div className="flex justify-between text-ink-700">
        <dt>Taxa de entrega</dt>
        <dd className="tabular-nums">{fulfillment === "pickup" ? "Grátis (retirada)" : quote.feeToConfirm ? "A combinar" : quote.neighborhood ? formatMoney(quote.deliveryFeeCents) : "Selecione o bairro"}</dd>
      </div>
      {quote.couponDiscountCents > 0 && (
        <div className="flex justify-between text-basil-700">
          <dt>Cupom {quote.coupon?.code}</dt>
          <dd className="tabular-nums">- {formatMoney(quote.couponDiscountCents)}</dd>
        </div>
      )}
      {quote.rewardDiscountCents > 0 && (
        <div className="flex justify-between text-basil-700">
          <dt>{quote.reward?.name}</dt>
          <dd className="tabular-nums">- {formatMoney(quote.rewardDiscountCents)}</dd>
        </div>
      )}
      <div className="flex items-baseline justify-between border-t border-ink-200/70 pt-3 text-ink-900">
        <dt className="text-base font-semibold">Total</dt>
        <dd className="text-2xl font-bold tabular-nums">{formatMoney(quote.totalCents)}</dd>
      </div>
      {fulfillment !== "pickup" && quote.feeToConfirm && <p className="text-xs text-ink-500">+ taxa de entrega, que a pizzaria confirma com você por telefone ou WhatsApp.</p>}
    </dl>
  );
}
