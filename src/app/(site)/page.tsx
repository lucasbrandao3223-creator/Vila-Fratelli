import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Bike, HeartHandshake, ShieldCheck, Wheat, Quote, Store } from "lucide-react";
import { getCatalog } from "@/lib/services/catalog";
import { getSettings } from "@/lib/services/settings";
import { getActiveNeighborhoods, getHours, getStoreStatus } from "@/lib/services/store";
import { getApprovedReviews, getReviewStats } from "@/lib/services/reviews";
import { ProductCard } from "@/components/site/product-card";
import { StoreStatusPill } from "@/components/site/store-status";
import { PizzaPlaceholder } from "@/components/site/pizza-placeholder";
import { realPizzaPhotos, STOCK } from "@/lib/real-photos";
import { LinkButton } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";
import { SectionHeading, Stars, Badge } from "@/components/ui/misc";
import { JsonLd, defaultDescription, restaurantJsonLd } from "@/lib/seo";
import { parseSettings } from "@/lib/settings-schema";
import { WEEKDAYS_SHORT, formatDate } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings().catch(() => parseSettings({}));
  const title = s.seo.title || `${s.store.name} — ${s.store.slogan}`;
  const description = s.seo.description || defaultDescription(s);
  const image = { url: "/images/og-default.jpg", width: 1200, height: 630, alt: s.store.name };
  return {
    openGraph: { type: "website", locale: "pt_BR", siteName: s.store.name, title, description, url: "/", images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

const PILLARS = [
  { icon: Wheat, title: "Ingredientes selecionados", text: "Escolhemos cada ingrediente pensando em sabor e frescor." },
  { icon: ShieldCheck, title: "Qualidade garantida", text: "Cuidado em cada etapa, do preparo da massa até a sua mesa." },
  { icon: Bike, title: "Entrega rápida", text: "Seu pedido sai do forno direto para você, com acompanhamento online." },
  { icon: HeartHandshake, title: "Feito com amor", text: "Receitas preparadas com carinho, como em casa de família." },
];

/** Faixa de preço real do cardápio (menor e maior preço), para o Google. */
function priceRange(products: { price: { price: number } | null }[]) {
  const prices = products.map((p) => p.price?.price).filter((n): n is number => typeof n === "number" && n > 0);
  if (!prices.length) return undefined;
  const fmt = (c: number) => `R$ ${Math.round(c / 100)}`;
  return `${fmt(Math.min(...prices))}–${fmt(Math.max(...prices))}`;
}

export default async function HomePage() {
  const [catalog, s, status, hours, stats, reviews, hoods] = await Promise.all([getCatalog(), getSettings(), getStoreStatus(), getHours(), getReviewStats(), getApprovedReviews(3), getActiveNeighborhoods()]);

  const hasSales = catalog.products.some((p) => p.soldCount > 0);
  const best = [...catalog.products]
    .filter((p) => (hasSales ? p.soldCount > 0 : p.featured))
    .sort((a, b) => (hasSales ? b.soldCount - a.soldCount : a.name.localeCompare(b.name)))
    .slice(0, 4);
  // Sem vendas e sem destaques marcados: uma seleção de sabores clássicos que tenham foto
  const CLASSICS = ["calabresa", "marguerita", "margherita", "portuguesa", "frango com catupiry", "mucarela", "mussarela", "5 queijos", "quatro queijos"];
  const norm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const withPhoto = catalog.products.filter((p) => p.imageUrl && p.type === "pizza");
  const curated = [...withPhoto.filter((p) => CLASSICS.includes(norm(p.name))).sort((a, b) => CLASSICS.indexOf(norm(a.name)) - CLASSICS.indexOf(norm(b.name))), ...withPhoto];
  const bestList = best.length ? best : [...new Map(curated.map((p) => [p.id, p])).values()].slice(0, 4).concat(withPhoto.length ? [] : catalog.products.slice(0, 4));
  const promos = catalog.activePromotions.filter((p) => p.showOnHome).slice(0, 3);
  const catImage = (catId: string) => catalog.products.find((p) => p.categoryId === catId && p.imageUrl)?.imageUrl ?? null;
  const today = WEEKDAYS_SHORT[new Date().getDay()];
  // Fotos reais das pizzas da casa nas áreas grandes (as ilustrativas só se ainda não houver fotos)
  const photos = realPizzaPhotos(catalog.products);
  const heroPhoto = photos[0];
  const aboutPhoto = photos[1];
  const ctaPhoto = photos[2];

  return (
    <>
      <JsonLd data={restaurantJsonLd(s, hours, stats, { neighborhoods: hoods.map((n) => n.name), priceRange: priceRange(catalog.products) })} />

      {/* ───────── Hero ───────── */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute -top-40 -right-40 size-[38rem] rounded-full bg-cream-200/70 blur-3xl" />
        <div className="container-page relative grid items-center gap-10 pt-8 pb-16 md:pt-12 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:pb-24">
          <div className="animate-fade-up">
            <div className="flex flex-wrap items-center gap-2">
              <StoreStatusPill open={status.open} hoursConfigured={status.hoursConfigured} label={status.open ? "Aberto agora · pedidos online" : status.canSchedule ? "Fechado agora · agende seu pedido" : "Fechado agora"} />
            </div>
            <h1 className="mt-6 text-[2.6rem] leading-[1.02] font-semibold text-ink-900 sm:text-6xl lg:text-[4.1rem]">
              <span className="block text-[0.42em] font-bold tracking-[0.28em] text-rosso-500 uppercase" style={{ fontFamily: "var(--font-sans)" }}>
                Vila Fratelli —
              </span>
              <span className="mt-3 block">
                Sabor, qualidade e <em className="font-medium text-rosso-500 italic">tradição</em> em cada fatia!
              </span>
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-ink-600">Uma experiência de sabor preparada com carinho para você.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <LinkButton href="/cardapio" size="lg" icon={<ArrowRight className="size-5" />} className="flex-row-reverse">
                Pedir agora
              </LinkButton>
              <LinkButton href="#cardapio" variant="secondary" size="lg">
                Conhecer cardápio
              </LinkButton>
            </div>
            <dl className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-ink-200/70 pt-6 pr-16 text-sm sm:pr-0">
              <div>
                <dt className="text-ink-500">Entrega</dt>
                <dd className="mt-1 font-semibold text-ink-900">{s.ordering.deliveryEnabled ? "Disponível" : "Indisponível"}</dd>
              </div>
              <div>
                <dt className="text-ink-500">Retirada</dt>
                <dd className="mt-1 font-semibold text-ink-900">{s.ordering.pickupEnabled ? "No balcão" : "Indisponível"}</dd>
              </div>
              {stats.count ? (
                <div>
                  <dt className="text-ink-500">Avaliação</dt>
                  <dd className="mt-1 font-semibold text-ink-900">{`${stats.average.toFixed(1)} ★ (${stats.count})`}</dd>
                </div>
              ) : (
                <div>
                  <dt className="text-ink-500">Pagamento</dt>
                  <dd className="mt-1 font-semibold text-ink-900">{(s.payments.pixEnabled || s.payments.pixOnDeliveryEnabled) && s.payments.cardOnDeliveryEnabled ? "Pix e cartão" : "Na entrega"}</dd>
                </div>
              )}
            </dl>
          </div>

          <div className="relative mx-auto w-full max-w-md lg:max-w-none">
            <div className="arch relative aspect-[4/5] overflow-hidden border-[10px] border-paper bg-cream-200 shadow-lift sm:aspect-[5/6]">
              {heroPhoto ? (
                <Image src={heroPhoto.src} alt={`Pizza da ${s.store.name}`} fill priority quality={70} sizes="(min-width:1024px) 46vw, 92vw" className="scale-[1.18] object-cover" />
              ) : (
                <Image src={STOCK.hero} alt="Pizza artesanal recém-saída do forno — imagem ilustrativa" fill priority quality={60} sizes="(min-width:1024px) 46vw, 92vw" className="object-cover object-[58%_center]" />
              )}
            </div>
            <div className="absolute -bottom-5 -left-2 flex items-center gap-3 rounded-2xl border border-ink-200/60 bg-paper px-4 py-3 shadow-lift sm:-left-8">
              <span className="grid size-10 place-items-center rounded-full bg-rosso-50 text-rosso-500">
                <Store className="size-5" />
              </span>
              <div className="text-sm">
                <p className="font-semibold text-ink-900">Peça online</p>
                <p className="text-ink-500">Entrega ou retirada</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ───────── Diferenciais ───────── */}
      <section aria-labelledby="diferenciais" className="border-y border-ink-200/60 bg-paper">
        <h2 id="diferenciais" className="sr-only">
          Nossos diferenciais
        </h2>
        <div className="container-page grid gap-px overflow-hidden sm:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map((p, i) => (
            <Reveal key={p.title} delay={i * 80} className="flex gap-4 px-2 py-8 sm:px-6">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-rosso-50 text-rosso-500">
                <p.icon className="size-6" strokeWidth={1.7} />
              </span>
              <div>
                <h3 className="text-lg font-semibold text-ink-900">{p.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-600">{p.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ───────── Mais vendidos ───────── */}
      {bestList.length > 0 && (
        <section className="container-page py-20 md:py-24">
          <SectionHeading
            eyebrow={hasSales ? "Mais vendidos" : "Destaques da casa"}
            title={hasSales ? "Os favoritos dos nossos clientes" : "Sabores para começar bem"}
            description={hasSales ? "Os sabores mais pedidos nos últimos dias." : "Uma seleção do nosso cardápio para você conhecer."}
            action={
              <Link href="/cardapio?ordenar=mais-vendidos" className="inline-flex items-center gap-1.5 text-sm font-semibold text-rosso-600 hover:gap-2.5 hover:text-rosso-700">
                Ver cardápio completo <ArrowRight className="size-4 transition-all" />
              </Link>
            }
          />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {bestList.map((p, i) => (
              <Reveal key={p.id} delay={i * 70}>
                <ProductCard p={p} className="h-full" />
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* ───────── Categorias ───────── */}
      <section id="cardapio" className="bg-cream-100 py-20 md:py-24">
        <div className="container-page">
          <SectionHeading eyebrow="Cardápio" title="Escolha por categoria" description="Das tradicionais às doces, encontre o sabor do seu momento." align="center" />
          {catalog.categories.length ? (
            <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-5">
              {catalog.categories.map((c, i) => {
                const img = catImage(c.id);
                return (
                  <Reveal key={c.id} delay={i * 60}>
                    <Link href={`/cardapio?categoria=${c.slug}`} className="group block text-center">
                      <div className="arch relative mx-auto aspect-[3/4] overflow-hidden border-[6px] border-paper bg-cream-300 shadow-soft transition-transform duration-500 group-hover:-translate-y-1.5 group-hover:shadow-lift">
                        {img ? (
                          <Image src={img} alt={c.name} fill sizes="(min-width:1024px) 220px, 45vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                        ) : (
                          <PizzaPlaceholder name={c.name} category={c.kind === "pizza" ? "pizza" : c.slug} sweet={c.slug.includes("doce")} />
                        )}
                      </div>
                      <h3 className="mt-4 text-lg font-semibold text-ink-900 group-hover:text-rosso-600">{c.name}</h3>
                      <p className="text-sm text-ink-500">{c.productCount} {c.productCount === 1 ? "opção" : "opções"}</p>
                    </Link>
                  </Reveal>
                );
              })}
            </div>
          ) : (
            <p className="text-center text-ink-500">O cardápio está sendo preparado. Volte em breve!</p>
          )}
        </div>
      </section>

      {/* ───────── Promoções ───────── */}
      {promos.length > 0 && (
        <section className="container-page py-20 md:py-24">
          <SectionHeading eyebrow="Promoções especiais" title="Aproveite enquanto dura" action={<LinkButton href="/promocoes" variant="secondary" size="sm">Ver todas</LinkButton>} />
          <div className="grid gap-5 lg:grid-cols-3">
            {promos.map((p, i) => (
              <Reveal key={p.id} delay={i * 80}>
                <Link href="/promocoes" className="group relative flex h-full min-h-56 overflow-hidden rounded-3xl bg-rosso-600 text-white shadow-soft">
                  {p.imageUrl && <Image src={p.imageUrl} alt="" fill sizes="(min-width:1024px) 33vw, 92vw" className="object-cover opacity-35 mix-blend-luminosity transition-transform duration-700 group-hover:scale-105" />}
                  <div className="relative flex flex-col justify-end p-7">
                    <Badge className="mb-3 w-fit bg-white/95 text-rosso-700">{p.discountType === "percent" ? `${p.value}% OFF` : `- R$ ${(p.value / 100).toFixed(2).replace(".", ",")}`}</Badge>
                    <h3 className="text-2xl font-semibold">{p.name}</h3>
                    {p.description && <p className="mt-2 text-sm text-white/85">{p.description}</p>}
                    {p.endsAt && <p className="mt-3 text-xs text-white/70">Válida até {formatDate(p.endsAt, s.timezone)}</p>}
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* ───────── Sobre ───────── */}
      <section className="overflow-hidden bg-paper py-20 md:py-28">
        <div className="container-page grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
          <Reveal className="relative order-2 lg:order-1">
            <div className="relative aspect-[5/4] overflow-hidden rounded-[2rem] bg-cream-200 shadow-lift">
              {aboutPhoto ? (
                <Image src={aboutPhoto.src} alt={`Pizza da ${s.store.name}`} fill sizes="(min-width:1024px) 45vw, 92vw" className="scale-[1.15] object-cover" />
              ) : (
                <Image src={STOCK.about} alt="Pizza compartilhada à mesa — imagem ilustrativa" fill sizes="(min-width:1024px) 45vw, 92vw" className="object-cover" />
              )}
            </div>
            <div aria-hidden className="absolute -right-4 -bottom-6 -z-0 hidden h-40 w-40 rounded-full border-[14px] border-rosso-500/10 lg:block" />
          </Reveal>
          <Reveal className="order-1 lg:order-2">
            <p className="eyebrow">Sobre a Vila Fratelli</p>
            <h2 className="mt-3 text-4xl leading-tight font-semibold text-ink-900 sm:text-5xl">{s.store.aboutTitle || "Feita para reunir pessoas ao redor da mesa"}</h2>
            <p className="mt-6 text-lg leading-relaxed text-ink-600">
              {s.store.aboutText
                ? s.store.aboutText.split("\n")[0]
                : "Acreditamos que uma boa pizza começa no cuidado com cada detalhe: ingredientes escolhidos com atenção, preparo cuidadoso e atendimento que faz você se sentir em casa."}
            </p>
            <ul className="mt-8 grid gap-3 sm:grid-cols-2">
              {["Qualidade", "Tradição", "Confiança", "Sabor", "Bom atendimento", "Profissionalismo"].map((v) => (
                <li key={v} className="flex items-center gap-3 text-ink-800">
                  <span className="size-1.5 rounded-full bg-rosso-500" />
                  {v}
                </li>
              ))}
            </ul>
            <LinkButton href="/sobre" variant="secondary" className="mt-9">
              Conheça nossa história
            </LinkButton>
          </Reveal>
        </div>
      </section>

      {/* ───────── Avaliações (só aparece quando já há avaliações publicadas) ───────── */}
      {reviews.length > 0 && (
      <section className="container-page py-20 md:py-24">
        <SectionHeading
          eyebrow="Avaliações"
          title="O que dizem nossos clientes"
          description={stats.count ? `Nota média ${stats.average.toFixed(1)} de 5, com base em ${stats.count} ${stats.count === 1 ? "avaliação" : "avaliações"} de pedidos entregues.` : undefined}
          action={stats.count ? <LinkButton href="/avaliacoes" variant="secondary" size="sm">Ver todas</LinkButton> : undefined}
        />
          <div className="grid gap-5 md:grid-cols-3">
            {reviews.map((r, i) => (
              <Reveal key={r.id} delay={i * 80}>
                <figure className="flex h-full flex-col rounded-3xl border border-ink-200/60 bg-paper p-7 shadow-soft">
                  <Quote className="size-8 text-rosso-200" />
                  <Stars value={r.rating} className="mt-4" />
                  <blockquote className="mt-3 flex-1 leading-relaxed text-ink-700">{r.comment || "Avaliou com nota " + r.rating + "."}</blockquote>
                  <figcaption className="mt-5 text-sm font-semibold text-ink-900">{r.displayName}</figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
      </section>
      )}

      {/* ───────── CTA ───────── */}
      <section className="container-page">
        <Reveal className="relative overflow-hidden rounded-[2.25rem] bg-rosso-500 text-white shadow-lift">
          <div className="grid items-center md:grid-cols-[1.2fr_1fr]">
            <div className="relative z-10 p-8 sm:p-12 lg:p-16">
              <p className="text-sm font-bold tracking-[0.2em] text-white/75 uppercase">{status.open ? `Aberto hoje (${today})` : "Faça seu pedido"}</p>
              <h2 className="mt-3 text-4xl leading-tight font-semibold sm:text-5xl">Bateu a vontade de pizza?</h2>
              <p className="mt-4 max-w-md text-lg text-white/85">Monte sua pizza do seu jeito, escolha entrega ou retirada e acompanhe tudo em tempo real.</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <LinkButton href="/cardapio" variant="light" size="lg">
                  Fazer meu pedido
                </LinkButton>
                <LinkButton href="/acompanhar" variant="ghost" size="lg" className="text-white hover:bg-white/10">
                  Acompanhar pedido
                </LinkButton>
              </div>
            </div>
            <div className="relative h-64 md:h-full md:min-h-[24rem]">
              <Image src={ctaPhoto?.src ?? STOCK.cta} alt="" fill sizes="(min-width:768px) 40vw, 100vw" className="object-cover md:[mask-image:linear-gradient(to_right,transparent,black_30%)]" />
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}
