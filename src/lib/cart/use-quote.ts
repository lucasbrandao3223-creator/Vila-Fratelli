"use client";
import { useEffect, useRef, useState } from "react";
import type { CartState } from "./store";

export type ClientQuote = {
  lines: ({ ok: true; productId: string; name: string; unitPriceCents: number; originalUnitPriceCents: number; totalCents: number; quantity: number } | { ok: false; productId: string; error: string })[];
  subtotalCents: number;
  deliveryFeeCents: number;
  couponDiscountCents: number;
  rewardDiscountCents: number;
  discountCents: number;
  totalCents: number;
  minOrderCents: number;
  coupon: { code: string; description: string | null; ok: boolean; error?: string; freeDelivery?: boolean } | null;
  reward: { id: string; name: string; pointsCost: number; ok: boolean; error?: string } | null;
  neighborhood: { id: string | null; name: string; feeCents: number; etaMinMinutes: number | null; etaMaxMinutes: number | null } | null;
  feeToConfirm?: boolean;
  loyaltyBalance: number | null;
  errors: string[];
};

/** Busca no servidor a cotação do carrinho (com debounce). Valores exibidos sempre vêm daqui. */
export function useQuote(state: CartState, enabled: boolean) {
  const [quote, setQuote] = useState<ClientQuote | null>(null);
  const [resolvedKey, setResolvedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);
  const key = JSON.stringify({
    items: state.lines.map((l) => l.config),
    fulfillment: state.fulfillment,
    neighborhoodId: state.fulfillment === "delivery" ? state.neighborhoodId : null,
    neighborhoodName: state.fulfillment === "delivery" ? state.neighborhoodName || null : null,
    couponCode: state.couponCode,
    rewardId: state.rewardId,
  });
  useEffect(() => {
    if (!enabled) return;
    const id = ++seq.current;
    const t = setTimeout(async () => {
      try {
        const res = await fetch("/api/cart/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: key });
        const data = await res.json();
        if (id !== seq.current) return;
        if (!res.ok || !data.ok) setError(data.error ?? "Não foi possível calcular os valores.");
        else {
          setQuote(data.quote);
          setError(null);
        }
      } catch {
        if (id === seq.current) setError("Sem conexão. Verifique sua internet.");
      } finally {
        if (id === seq.current) setResolvedKey(key);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [key, enabled]);
  const loading = enabled && resolvedKey !== key;
  return { quote, loading, error };
}
