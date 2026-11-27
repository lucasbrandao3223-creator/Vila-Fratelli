import Link from "next/link";
import { LinkButton } from "@/components/ui/button";

export function NotFoundContent() {
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <svg viewBox="0 0 120 120" className="w-32 text-rosso-500" aria-hidden>
        <circle cx="60" cy="60" r="52" fill="#e9c48a" />
        <circle cx="60" cy="60" r="44" fill="#d9a35a" />
        <path d="M60 60 L60 8 A52 52 0 0 1 105 34 Z" fill="var(--color-cream-50)" />
        {[[42, 46], [72, 66], [46, 78], [80, 46]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="7" fill="currentColor" />
        ))}
      </svg>
      <p className="mt-6 font-display text-7xl font-semibold text-rosso-500">404</p>
      <h1 className="mt-2 text-3xl font-semibold text-ink-900">Essa fatia sumiu…</h1>
      <p className="mt-3 max-w-md text-ink-600">A página que você procura não existe ou foi movida. Mas o cardápio continua aqui, quentinho.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <LinkButton href="/cardapio">Ver cardápio</LinkButton>
        <LinkButton href="/" variant="secondary">
          Página inicial
        </LinkButton>
      </div>
      <Link href="/contato" className="mt-6 text-sm font-semibold text-ink-500 hover:text-rosso-600">
        Precisa de ajuda? Fale com a gente
      </Link>
    </div>
  );
}
