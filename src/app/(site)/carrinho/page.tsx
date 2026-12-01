import type { Metadata } from "next";
import { getActiveNeighborhoods } from "@/lib/services/store";
import { getSettings } from "@/lib/services/settings";
import { getCatalog } from "@/lib/services/catalog";
import { CartView } from "@/components/site/cart-view";

export const metadata: Metadata = { title: "Carrinho", robots: { index: false } };

export default async function CartPage() {
  const [neighborhoods, s, catalog] = await Promise.all([getActiveNeighborhoods(), getSettings(), getCatalog()]);
  const drinks = catalog.products.filter((p) => p.type === "simple").sort((a, b) => b.popularity - a.popularity).slice(0, 4);
  return (
    <div className="container-page pt-8 pb-10 md:pt-12">
      <p className="eyebrow">Seu pedido</p>
      <h1 className="mt-3 text-4xl font-semibold text-ink-900 sm:text-5xl">Carrinho</h1>
      {s.legal.sellsAlcohol && <p className="mt-3 text-sm font-semibold text-ink-700">Venda de bebidas alcoólicas proibida para menores de 18 anos.</p>}
      <CartView
        neighborhoods={neighborhoods.map((n) => ({ id: n.id, name: n.name, feeCents: n.feeCents }))}
        deliveryEnabled={s.ordering.deliveryEnabled}
        pickupEnabled={s.ordering.pickupEnabled}
        upsell={drinks}
      />
    </div>
  );
}
