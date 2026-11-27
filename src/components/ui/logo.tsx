import { cn } from "@/lib/utils";

/** Marca: arco de vila italiana com folha de manjericão + logotipo tipográfico. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 48" className={cn("h-10 w-auto", className)} aria-hidden>
      <path d="M4 46V20C4 10.6 11.2 3 20 3s16 7.6 16 17v26" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M11 46V22c0-5.5 4-10 9-10s9 4.5 9 10v24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity=".55" />
      <path d="M20 37c-5.5-3.3-6.6-9.3-1.2-15 4.9 4.3 5.4 10.5 1.2 15Z" fill="#4a6a3a" />
      <path d="M20 37v-12" stroke="#fffdf8" strokeWidth="1" strokeLinecap="round" />
      <path d="M2 46h36" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className, light = false, logoUrl }: { className?: string; light?: boolean; logoUrl?: string }) {
  if (logoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logoUrl} alt="Vila Fratelli Pizzaria" className={cn("h-11 w-auto", className)} />;
  }
  return (
    <span className={cn("inline-flex items-center gap-2.5", light ? "text-cream-50" : "text-rosso-500", className)}>
      <LogoMark />
      <span className="flex flex-col leading-none">
        <span className={cn("font-display text-[1.45rem] font-semibold tracking-tight", light ? "text-cream-50" : "text-ink-900")}>Vila Fratelli</span>
        <span className="mt-1 text-[0.6rem] font-bold tracking-[0.32em] uppercase">Pizzaria</span>
      </span>
    </span>
  );
}
