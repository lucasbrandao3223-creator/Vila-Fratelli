import type { Metadata } from "next";
import Image from "next/image";
import { Percent } from "lucide-react";
import { getCatalog } from "@/lib/services/catalog";
import { getSettings } from "@/lib/services/settings";
import { ProductCard } from "@/components/site/product-card";
import { Badge, EmptyState } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { formatDate, WEEKDAYS } from "@/lib/time";
import { formatMoney } from "@/lib/utils";

export const metadata: Metadata = { title: "Promoções", description: "Promoções e ofertas especiais da Vila Fratelli Pizzaria.", alternates: { canonical: "/promocoes" } };

export default async function PromotionsPage() {
  const [catalog, s] = await Promise.all([getCatalog(), getSettings()]);
  const onSale = catalog.products.filter((p) => p.price && p.price.price < p.price.original);
  const now = new Date();
  const all = catalog.activePromotions;
  return (
    <div className="container-page pt-8 pb-10 md:pt-12">
      <p className="eyebrow">Promoções especiais</p>
      <h1 className="mt-3 text-4xl font-semibold text-ink-900 sm:text-5xl">Ofertas da casa</h1>
      <p className="mt-3 max-w-xl text-ink-600">Descontos aplicados automaticamente no carrinho — sem precisar de cupom.</p>

      {all.length > 0 ? (
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {all.map((p) => (
            <article key={p.id} className="relative flex min-h-56 overflow-hidden rounded-3xl bg-rosso-600 text-white shadow-soft">
              {p.imageUrl && <Image src={p.imageUrl} alt="" fill sizes="(min-width:768px) 50vw, 92vw" className="object-cover opacity-30 mix-blend-luminosity" />}
              <div className="relative flex flex-col justify-end p-7">
                <Badge className="mb-3 w-fit bg-white/95 text-rosso-700">{p.discountType === "percent" ? `${p.value}% OFF` : `- ${formatMoney(p.value)} por item`}</Badge>
                <h2 className="text-2xl font-semibold">{p.name}</h2>
                {p.description && <p className="mt-2 text-white/85">{p.description}</p>}
                <p className="mt-3 text-xs text-white/75">
                  {p.daysOfWeek.length ? `Válida: ${p.daysOfWeek.map((d) => WEEKDAYS[d]).join(", ")}. ` : ""}
                  {p.endsAt ? `Até ${formatDate(p.endsAt, s.timezone)}.` : ""}
                </p>
              </div>
            </article>
          ))}
        </div>
      ) : null}

      {onSale.length > 0 ? (
        <section className="mt-14">
          <h2 className="mb-6 text-3xl font-semibold text-ink-900">Produtos em promoção hoje</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {onSale.map((p) => (
              <ProductCard key={p.id} p={p} showCategory />
            ))}
          </div>
        </section>
      ) : (
        <EmptyState
          className="mt-10"
          icon={<Percent className="size-7" />}
          title={all.length ? "Nenhuma promoção válida hoje" : "Nenhuma promoção no momento"}
          description={all.length ? `As ofertas acima valem em dias específicos. Hoje é ${WEEKDAYS[now.getDay()]?.toLowerCase()}.` : "Fique de olho: novidades aparecem por aqui."}
          action={<LinkButton href="/cardapio">Ver cardápio</LinkButton>}
        />
      )}
    </div>
  );
}
