import type { Metadata } from "next";
import { getSettings } from "@/lib/services/settings";
import { getCatalog } from "@/lib/services/catalog";
import { getStoreStatus } from "@/lib/services/store";
import { MenuBrowser } from "@/components/site/menu-browser";
import { StoreStatusPill } from "@/components/site/store-status";
import { Alert } from "@/components/ui/misc";
import { JsonLd, breadcrumbJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/env";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings().catch(() => null);
  const city = s?.address.city;
  return {
    title: city ? `Cardápio — pizzaria em ${city}` : "Cardápio",
    description: `Cardápio${s ? ` da ${s.store.name}` : ""}${city ? ` em ${city}` : ""}: pizzas salgadas e doces em vários tamanhos, meio a meio, bordas recheadas, porções, lanches e bebidas. Peça online.`.slice(0, 160),
    alternates: { canonical: "/cardapio" },
  };
}

export default async function MenuPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [catalog, status, sp] = await Promise.all([getCatalog(), getStoreStatus(), searchParams]);
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const menuLd = {
    "@context": "https://schema.org",
    "@type": "Menu",
    name: "Cardápio Vila Fratelli",
    url: `${SITE_URL}/cardapio`,
    hasMenuSection: catalog.categories.map((c) => ({
      "@type": "MenuSection",
      name: c.name,
      hasMenuItem: catalog.products
        .filter((p) => p.categoryId === c.id)
        .map((p) => ({
          "@type": "MenuItem",
          name: p.name,
          description: p.description,
          url: `${SITE_URL}/cardapio/${p.slug}`,
          ...(p.price ? { offers: { "@type": "Offer", price: (p.price.price / 100).toFixed(2), priceCurrency: "BRL" } } : {}),
        })),
    })),
  };
  return (
    <div className="container-page pt-8 pb-10 md:pt-12">
      <JsonLd data={menuLd} />
      <JsonLd data={breadcrumbJsonLd([{ name: "Início", path: "/" }, { name: "Cardápio", path: "/cardapio" }])} />
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow">Nosso cardápio</p>
          <h1 className="mt-3 text-4xl font-semibold text-ink-900 sm:text-5xl">Escolha, personalize, peça.</h1>
          <p className="mt-3 max-w-xl text-ink-600">Pizzas no tamanho que você quiser, meio a meio, com borda recheada e adicionais.</p>
        </div>
        <StoreStatusPill open={status.open} hoursConfigured={status.hoursConfigured} />
      </div>
      {!status.open && (
        <Alert tone="warning" className="mt-6" title={status.reason ?? "Loja fechada"}>
          {status.canSchedule ? "Você pode montar seu pedido agora e agendar para um horário disponível no checkout." : "Você pode montar seu carrinho, mas só será possível finalizar quando a loja abrir."}
        </Alert>
      )}
      <div className="mt-6">
        {catalog.products.length ? (
          <MenuBrowser products={catalog.products} categories={catalog.categories} initial={{ q: one(sp.q), categoria: one(sp.categoria), ordenar: one(sp.ordenar), ate: one(sp.ate) }} />
        ) : (
          <Alert title="Cardápio em preparação">Nenhum produto disponível no momento. Volte em breve!</Alert>
        )}
      </div>
    </div>
  );
}
