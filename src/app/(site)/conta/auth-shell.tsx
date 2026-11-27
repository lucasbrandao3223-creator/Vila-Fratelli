import Image from "next/image";

export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="container-page grid items-center gap-10 py-10 md:py-16 lg:grid-cols-2">
      <div className="mx-auto w-full max-w-md">
        <h1 className="text-4xl font-semibold text-ink-900">{title}</h1>
        {subtitle && <p className="mt-2 text-ink-600">{subtitle}</p>}
        <div className="mt-8 rounded-3xl border border-ink-200/70 bg-paper p-6 shadow-soft sm:p-8">{children}</div>
        {footer && <div className="mt-6 text-center text-sm text-ink-600">{footer}</div>}
      </div>
      <div className="arch relative hidden aspect-[4/5] max-h-[38rem] overflow-hidden border-[10px] border-paper shadow-lift lg:block">
        <Image src="/images/promo-queijo.webp" alt="" fill sizes="45vw" className="object-cover" />
      </div>
    </div>
  );
}
