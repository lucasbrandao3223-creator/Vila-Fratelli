import type { Metadata } from "next";
import Image from "next/image";
import { getSettings } from "@/lib/services/settings";
import { LinkButton } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";

export const metadata: Metadata = { title: "Sobre nós", description: "Conheça a Vila Fratelli Pizzaria: qualidade, tradição e sabor em cada fatia.", alternates: { canonical: "/sobre" } };

const VALUES = [
  ["Qualidade", "Ingredientes escolhidos com atenção e preparo cuidadoso em cada etapa."],
  ["Tradição", "Receitas que respeitam o jeito clássico de fazer pizza."],
  ["Confiança", "Transparência nos preços, no preparo e no acompanhamento do seu pedido."],
  ["Atendimento", "Gente atenciosa, do primeiro contato até a entrega."],
];

export default async function AboutPage() {
  const s = await getSettings();
  const paragraphs = s.store.aboutText ? s.store.aboutText.split(/\n{1,}/).filter(Boolean) : null;
  return (
    <>
      <section className="container-page grid items-center gap-12 pt-8 pb-16 md:pt-12 lg:grid-cols-2">
        <div>
          <p className="eyebrow">Sobre nós</p>
          <h1 className="mt-3 text-4xl leading-tight font-semibold text-ink-900 sm:text-5xl">{s.store.aboutTitle || "Uma pizzaria feita para reunir pessoas"}</h1>
          <div className="prose-vf mt-6 text-lg">
            {paragraphs ? (
              paragraphs.map((p, i) => <p key={i}>{p}</p>)
            ) : (
              <>
                <p>Na Vila Fratelli, acreditamos que pizza merece cuidado em cada detalhe: ingredientes selecionados, preparo atencioso e o carinho de quem gosta de receber bem.</p>
                <p>Aqui você monta sua pizza como preferir, acompanha o pedido em tempo real e recebe tudo quentinho, com a qualidade de sempre.</p>
              </>
            )}
          </div>
          {s.store.foundedYear && <p className="mt-4 text-sm font-semibold text-rosso-600">Desde {s.store.foundedYear}</p>}
          <LinkButton href="/cardapio" className="mt-8">
            Conhecer o cardápio
          </LinkButton>
        </div>
        <div className="arch relative aspect-[4/5] overflow-hidden border-[10px] border-paper shadow-lift">
          <Image src="/images/hero-forno.webp" alt="Pizza saindo do forno — imagem ilustrativa" fill sizes="(min-width:1024px) 45vw, 92vw" className="object-cover" priority />
        </div>
      </section>
      <section className="bg-paper py-16 md:py-20">
        <div className="container-page">
          <h2 className="text-center text-3xl font-semibold text-ink-900 sm:text-4xl">No que acreditamos</h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map(([t, d], i) => (
              <Reveal key={t} delay={i * 80} className="rounded-3xl border border-ink-200/70 bg-cream-50 p-6">
                <span className="font-display text-4xl text-rosso-500">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-3 text-xl font-semibold text-ink-900">{t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">{d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      <section className="container-page grid gap-5 pt-16 md:grid-cols-2">
        <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem]">
          <Image src="/images/sobre-mesa.webp" alt="Pessoas compartilhando pizza — imagem ilustrativa" fill sizes="(min-width:768px) 50vw, 92vw" className="object-cover" />
        </div>
        <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem]">
          <Image src="/images/menu/bufala.webp" alt="Pizza margherita de búfala — imagem ilustrativa" fill sizes="(min-width:768px) 50vw, 92vw" className="object-cover" />
        </div>
        <p className="text-xs text-ink-400 md:col-span-2">Imagens ilustrativas.</p>
      </section>
    </>
  );
}
