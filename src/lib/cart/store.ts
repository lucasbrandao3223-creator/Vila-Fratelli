"use client";
import { useSyncExternalStore } from "react";
import type { LineConfig } from "@/lib/pricing/engine";

/**
 * Carrinho no navegador (localStorage) — sobrevive a recarregamentos e sincroniza entre abas.
 * Os preços aqui são apenas para exibição; o servidor recalcula tudo na cotação e no checkout.
 */
export type CartLine = {
  id: string;
  config: LineConfig;
  snapshot: { name: string; slug: string; imageUrl: string | null; unitPriceCents: number; summary: string[] };
};
export type CartState = {
  lines: CartLine[];
  couponCode?: string;
  rewardId?: string;
  fulfillment?: "delivery" | "pickup";
  neighborhoodId?: string;
  /** bairro digitado quando a pizzaria ainda não cadastrou bairros */
  neighborhoodName?: string;
};

const KEY = "vf_cart_v1";
const EMPTY: CartState = { lines: [] };
let state: CartState = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function sanitize(raw: unknown): CartState {
  if (!raw || typeof raw !== "object") return EMPTY;
  const r = raw as Partial<CartState>;
  const lines = Array.isArray(r.lines)
    ? r.lines
        .filter((l): l is CartLine => !!l && typeof l.id === "string" && !!l.config && typeof l.config.productId === "string" && !!l.snapshot)
        .map((l) => ({ ...l, config: { ...l.config, quantity: Math.min(99, Math.max(1, Math.floor(Number(l.config.quantity) || 1))) } }))
        .slice(0, 50)
    : [];
  return {
    lines,
    couponCode: typeof r.couponCode === "string" ? r.couponCode.slice(0, 40) : undefined,
    rewardId: typeof r.rewardId === "string" ? r.rewardId : undefined,
    fulfillment: r.fulfillment === "delivery" || r.fulfillment === "pickup" ? r.fulfillment : undefined,
    neighborhoodId: typeof r.neighborhoodId === "string" ? r.neighborhoodId : undefined,
    neighborhoodName: typeof r.neighborhoodName === "string" ? r.neighborhoodName.slice(0, 80) : undefined,
  };
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    state = sanitize(JSON.parse(localStorage.getItem(KEY) ?? "null"));
  } catch {
    state = EMPTY;
  }
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    try {
      state = sanitize(JSON.parse(e.newValue ?? "null"));
    } catch {
      state = EMPTY;
    }
    listeners.forEach((l) => l());
  });
}

function set(next: CartState) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* modo privado / armazenamento cheio: mantém em memória */
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  load();
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useCart() {
  return useSyncExternalStore(
    subscribe,
    () => {
      load();
      return state;
    },
    () => EMPTY,
  );
}

/** true depois que o carrinho foi lido do armazenamento (evita "carrinho vazio" piscando). */
export function useCartHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

/** Identidade do item sem a quantidade (sabores/opções em qualquer ordem). */
function sameItemKey(c: LineConfig) {
  const sorted = (a?: string[]) => [...(a ?? [])].sort().join(",");
  return [c.productId, c.sizeId ?? "", sorted(c.flavorIds), sorted(c.optionIds), sorted(c.removedIngredients), (c.notes ?? "").trim(), JSON.stringify(c.combo ?? [])].join("|");
}

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

export const cart = {
  get: () => (load(), state),
  add(config: LineConfig, snapshot: CartLine["snapshot"]) {
    load();
    // mesmo item com as mesmas escolhas: soma a quantidade em vez de criar outra linha
    const key = sameItemKey(config);
    const existing = state.lines.find((l) => sameItemKey(l.config) === key);
    if (existing) {
      const quantity = Math.min(99, existing.config.quantity + config.quantity);
      set({ ...state, lines: state.lines.map((l) => (l.id === existing.id ? { ...l, config: { ...l.config, quantity } } : l)) });
      return;
    }
    set({ ...state, lines: [...state.lines, { id: newId(), config, snapshot }] });
  },
  replace(id: string, config: LineConfig, snapshot: CartLine["snapshot"]) {
    load();
    set({ ...state, lines: state.lines.map((l) => (l.id === id ? { id, config, snapshot } : l)) });
  },
  setQuantity(id: string, qty: number) {
    load();
    const q = Math.min(99, Math.max(1, Math.floor(qty)));
    set({ ...state, lines: state.lines.map((l) => (l.id === id ? { ...l, config: { ...l.config, quantity: q } } : l)) });
  },
  remove(id: string) {
    load();
    set({ ...state, lines: state.lines.filter((l) => l.id !== id) });
  },
  setMeta(meta: Partial<Omit<CartState, "lines">>) {
    load();
    set({ ...state, ...meta });
  },
  clear() {
    set({ lines: [], fulfillment: state.fulfillment, neighborhoodId: state.neighborhoodId, neighborhoodName: state.neighborhoodName });
  },
  count: (s: CartState) => s.lines.reduce((a, l) => a + l.config.quantity, 0),
};
