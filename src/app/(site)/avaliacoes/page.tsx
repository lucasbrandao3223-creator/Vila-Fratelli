import type { Metadata } from "next";
import Link from "next/link";
import { MessageSquareQuote } from "lucide-react";
import { getApprovedReviews, getReviewStats } from "@/lib/services/reviews";
import { getSettings } from "@/lib/services/settings";
import { EmptyState, Stars } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { formatDate } from "@/lib/time";

export const metadata: Metadata = { title: "Avaliações", description: "Avaliações de clientes da Vila Fratelli Pizzaria.", alternates: { canonical: "/avaliacoes" } };
const PER_PAGE = 12;

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  const sp = await searchParams;
  const page = Math.max(1, Math.min(1000, Number(sp.pagina) || 1));
  const [stats, reviews, s] = await Promise.all([getReviewStats(), getApprovedReviews(PER_PAGE, (page - 1) * PER_PAGE), getSettings()]);
  const pages = Math.max(1, Math.ceil(stats.count / PER_PAGE));
  return (
    <div className="container-page pt-8 pb-10 md:pt-12">
      <p className="eyebrow">Avaliações</p>
      <h1 className="mt-3 text-4xl font-semibold text-ink-900 sm:text-5xl">Quem prova, conta</h1>
      <p className="mt-3 max-w-2xl text-ink-600">Todas as avaliações vêm de clientes com pedidos entregues e passam por moderação antes de serem publicadas (removemos apenas conteúdo ofensivo ou dados pessoais).</p>
      {stats.count > 0 && (
        <div className="mt-8 inline-flex items-center gap-4 rounded-3xl border border-ink-200/70 bg-paper px-6 py-4 shadow-soft">
          <span className="font-display text-5xl font-semibold text-ink-900">{stats.average.toFixed(1)}</span>
          <div>
            <Stars value={stats.average} size={20} />
            <p className="text-sm text-ink-500">
              {stats.count} {stats.count === 1 ? "avaliação" : "avaliações"}
            </p>
          </div>
        </div>
      )}
      {reviews.length ? (
        <div className="mt-10 columns-1 gap-5 md:columns-2 lg:columns-3">
          {reviews.map((r) => (
            <figure key={r.id} className="mb-5 break-inside-avoid rounded-3xl border border-ink-200/70 bg-paper p-6 shadow-soft">
              <Stars value={r.rating} />
              {r.comment && <blockquote className="mt-3 leading-relaxed text-ink-700">{r.comment}</blockquote>}
              <figcaption className="mt-4 text-sm">
                <span className="font-semibold text-ink-900">{r.displayName}</span> <span className="text-ink-400">· {formatDate(r.createdAt, s.timezone)}</span>
              </figcaption>
              {r.reply && (
                <div className="mt-4 rounded-2xl bg-cream-100 p-4 text-sm text-ink-700">
                  <p className="font-semibold text-rosso-700">Resposta da Vila Fratelli</p>
                  <p className="mt-1">{r.reply}</p>
                </div>
              )}
            </figure>
          ))}
        </div>
      ) : (
        <EmptyState className="mt-10" icon={<MessageSquareQuote className="size-7" />} title="Ainda não há avaliações publicadas" description="Fez um pedido? Assim que ele for entregue, você poderá avaliá-lo pela página de acompanhamento." action={<LinkButton href="/acompanhar" variant="secondary">Acompanhar meu pedido</LinkButton>} />
      )}
      {pages > 1 && (
        <nav className="mt-8 flex justify-center gap-2" aria-label="Paginação">
          {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
            <Link key={p} href={`/avaliacoes?pagina=${p}`} aria-current={p === page ? "page" : undefined} className={p === page ? "grid size-10 place-items-center rounded-full bg-ink-900 text-cream-50" : "grid size-10 place-items-center rounded-full bg-paper text-ink-700 hover:bg-cream-200"}>
              {p}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
