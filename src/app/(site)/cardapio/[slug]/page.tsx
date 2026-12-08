import type { Metadata } from "next";
import { formatMoney } from "@/lib/utils";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeft, Clock, Leaf } from "lucide-react";
import { getProductBySlug, customizerData } from "@/lib/services/catalog";
import { getStoreStatus } from "@/lib/services/store";
import { getSettings } from "@/lib/services/settings";
import { Customizer } from "@/components/site/customizer";
import { ProductCard } from "@/components/site/product-card";
import { PizzaPlaceholder } from "@/components/site/pizza-placeholder";
import { FavoriteButton } from "@/components/site/favorite-button";
import { Badge, Price, Alert } from "@/components/ui/misc";
import { JsonLd, breadcrumbJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/env";
import { getCurrentUser } from "@/lib/auth/session";
import { isFavorite } from "@/lib/services/customers";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [{ product }, s] = await Promise.all([getProductBySlug(slug), getSettings().catch(() => null)]);
  if (!product) return { title: "Produto não encontrado" };
  const city = s?.address.city;
  const kind = product.type === "pizza" ? (product.categorySlug.includes("doce") ? "Pizza doce" : "Pizza") : product.categoryName;
  const price = product.price ? ` ${product.price.hasSizes ? "A partir de " : ""}${formatMoney(product.price.price)}.` : "";
  return {
    title: `${product.type === "pizza" ? `Pizza ${product.name}` : product.name}${city ? ` em ${city}` : ""}`,
    description: `${kind} ${product.name} da ${s?.store.name ?? "Vila Fratelli"}${city ? ` em ${city}` : ""}${product.description ? `: ${product.description}` : ""}.${price} Peça online para entrega.`.replace(/\.\./g, ".").slice(0, 160),
    alternates: { canonical: `/cardapio/${product.slug}` },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      siteName: s?.store.name,
      title: `${product.name} | ${s?.store.shortName ?? "Vila Fratelli"}`,
      description: product.description || undefined,
      url: `/cardapio/${product.slug}`,
      images: [{ url: product.imageUrl ?? "/images/og-default.jpg", alt: product.imageAlt ?? product.name }],
    },
    twitter: { card: "summary_large_image", images: [product.imageUrl ?? "/images/og-default.jpg"] },
  };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const [{ catalog, product }, status, user] = await Promise.all([getProductBySlug(slug), getStoreStatus(), getCurrentUser()]);
  if (!product) notFound();
  const data = customizerData(catalog, product.id);
  if (!data) notFound();
  const fav = user ? await isFavorite(user.id, product.id) : false;

  const recommended = catalog.products
    .filter((p) => p.id !== product.id && (product.type === "simple" ? p.type === "pizza" : /refrigerante|bebida|suco/.test(p.categorySlug) || p.categoryId === product.categoryId))
    .sort((a, b) => Number(/refrigerante|bebida/.test(b.categorySlug)) - Number(/refrigerante|bebida/.test(a.categorySlug)) || Number(!!b.imageUrl) - Number(!!a.imageUrl) || b.popularity - a.popularity)
    .slice(0, 4);

  const ld = {
    "@context": "https://schema.org",
    "@type": "MenuItem",
    name: product.name,
    description: product.description,
    url: `${SITE_URL}/cardapio/${product.slug}`,
    ...(product.imageUrl ? { image: `${SITE_URL}${product.imageUrl}` } : {}),
    ...(product.price ? { offers: { "@type": "Offer", price: (product.price.price / 100).toFixed(2), priceCurrency: "BRL", availability: "https://schema.org/InStock" } } : {}),
    ...(product.tags.includes("vegetariana") ? { suitableForDiet: "https://schema.org/VegetarianDiet" } : {}),
  };

  return (
    <div className="container-page pt-6 pb-32 2xl:pb-12">
      <JsonLd data={ld} />
      <JsonLd data={breadcrumbJsonLd([{ name: "Início", path: "/" }, { name: "Cardápio", path: "/cardapio" }, { name: product.name, path: `/cardapio/${product.slug}` }])} />
      <nav aria-label="Trilha" className="mb-6 flex items-center gap-1 text-sm text-ink-500">
        <Link href="/cardapio" className="inline-flex items-center gap-1 font-semibold text-ink-700 hover:text-rosso-600">
          <ChevronLeft className="size-4" /> Cardápio
        </Link>
        <span aria-hidden>/</span>
        <Link href={`/cardapio?categoria=${product.categorySlug}`} className="hover:text-rosso-600">
          {product.categoryName}
        </Link>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,22rem)_1fr] lg:gap-10 xl:grid-cols-[minmax(0,26rem)_1fr] xl:gap-14">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <div className="relative aspect-square overflow-hidden rounded-[2rem] bg-cream-200 shadow-soft">
            {product.imageUrl ? (
              <Image src={product.imageUrl} alt={product.imageAlt ?? product.name} fill priority sizes="(min-width:1024px) 30rem, 92vw" className="object-cover" />
            ) : (
              <PizzaPlaceholder name={product.name} sweet={product.categorySlug.includes("doce")} category={product.type === "pizza" ? "pizza" : product.categorySlug} />
            )}
            <div className="absolute top-4 right-4">
              <FavoriteButton productId={product.id} initial={fav} loggedIn={!!user} />
            </div>
          </div>
          <p className="mt-2 text-center text-xs text-ink-500">Imagem ilustrativa</p>
          <div className="mt-6">
            <div className="flex flex-wrap gap-2">
              {product.promoName && <Badge tone="red">{product.promoName}</Badge>}
              {product.isNew && <Badge tone="dark">Novidade</Badge>}
              {product.tags.includes("vegetariana") && (
                <Badge tone="green">
                  <Leaf className="size-3" /> Vegetariana
                </Badge>
              )}
            </div>
            <h1 className="mt-3 text-4xl leading-tight font-semibold text-ink-900">{product.name}</h1>
            <p className="mt-3 leading-relaxed text-ink-600">{product.description}</p>
            {product.ingredients.length > 0 && (
              <p className="mt-4 text-sm text-ink-700">
                <span className="font-semibold">Ingredientes:</span> {product.ingredients.join(", ")}.
              </p>
            )}
            {product.comboIncludes.length > 0 && (
              <p className="mt-4 text-sm text-ink-700">
                <span className="font-semibold">Inclui também:</span> {product.comboIncludes.join(", ")}.
              </p>
            )}
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2">
              {product.price && (
                <div>
                  {product.price.hasSizes && <span className="block text-xs font-semibold tracking-wide text-ink-500 uppercase">a partir de</span>}
                  <Price cents={product.price.price} original={product.price.original} size="lg" />
                </div>
              )}
              {product.prepTimeMinutes ? (
                <span className="inline-flex items-center gap-1.5 text-sm text-ink-600">
                  <Clock className="size-4" /> Preparo estimado: ~{product.prepTimeMinutes} min
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div>
          {!status.open && (
            <Alert tone="warning" className="mb-6" title={status.reason ?? "Loja fechada"}>
              {status.canSchedule ? "Monte seu pedido e agende um horário no checkout." : "Você pode montar o carrinho, mas só poderá finalizar quando abrirmos."}
            </Alert>
          )}
          <Suspense fallback={<div className="skeleton h-96" />}>
            <Customizer productId={product.id} slug={product.slug} imageUrl={product.imageUrl} catalog={data} storeOpen={status.open} />
          </Suspense>
        </div>
      </div>

      {recommended.length > 0 && (
        <section className="mt-20" aria-labelledby="recomendados">
          <h2 id="recomendados" className="mb-6 text-3xl font-semibold text-ink-900">
            Combina com seu pedido
          </h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {recommended.map((p) => (
              <ProductCard key={p.id} p={p} showCategory />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
