import { cn } from "@/lib/utils";

/** Logotipo oficial da Vila Fratelli (fundo transparente). Proporção 414 × 56. */
const WORDMARK = { src: "/logo-vila-fratelli.webp", w: 414, h: 56 };

/** Selo redondo oficial (círculo vermelho com o nome) — usado em ícones e no chat. */
export function LogoMark({ className }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/icon-192.png" alt="" width={192} height={192} className={cn("h-10 w-10 rounded-full", className)} aria-hidden />;
}

/**
 * Logo do site. Em fundo claro, o logotipo direto; em fundo escuro (`light`), sobre uma
 * etiqueta branca, como no selo original. Se um logo for enviado pelo painel, ele tem prioridade.
 */
export function Logo({ className, light = false, logoUrl, tagline = true }: { className?: string; light?: boolean; logoUrl?: string; tagline?: boolean }) {
  if (logoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logoUrl} alt="Vila Fratelli Pizzaria" className={cn("h-11 w-auto", className)} />;
  }
  return (
    <span className={cn("inline-flex flex-col items-start leading-none", light && "rounded-2xl bg-white px-3.5 py-2.5 shadow-soft", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={WORDMARK.src} alt="Vila Fratelli Pizzaria" width={WORDMARK.w} height={WORDMARK.h} className="h-7 w-auto sm:h-8" />
      {tagline && <span aria-hidden className="mt-1 pl-0.5 text-[0.6rem] font-bold tracking-[0.38em] text-rosso-600 uppercase">Pizzaria</span>}
    </span>
  );
}
