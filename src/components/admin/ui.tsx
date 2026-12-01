import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/misc";
import type { OrderStatus, PaymentStatus } from "@/lib/db/schema";

export function AdminHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-semibold text-ink-900">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-ink-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, description, children, className, id, actions }: { title?: string; description?: ReactNode; children: ReactNode; className?: string; id?: string; actions?: ReactNode }) {
  return (
    <section id={id} className={cn("scroll-mt-24 rounded-3xl border border-ink-200/70 bg-paper p-5 shadow-soft sm:p-6", className)}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="font-display text-xl font-semibold text-ink-900">{title}</h2>}
            {description && <p className="mt-1 text-sm text-ink-500">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatTile({ label, value, hint, href }: { label: string; value: string; hint?: string; href?: string }) {
  const body = (
    <>
      <p className="text-sm text-ink-500">{label}</p>
      <p className="mt-1 font-display text-3xl font-semibold text-ink-900 tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-500">{hint}</p>}
    </>
  );
  const cls = "block rounded-3xl border border-ink-200/70 bg-paper p-5 shadow-soft";
  return href ? (
    <Link href={href} className={cn(cls, "transition-shadow hover:shadow-lift")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export const th = "px-4 py-3 text-left text-xs font-semibold tracking-wide text-ink-500 uppercase";
export const td = "px-4 py-3 align-top";

export function Table({ children, className, label = "Tabela" }: { children: ReactNode; className?: string; label?: string }) {
  return (
    // tabIndex: permite rolar a tabela para os lados pelo teclado
    <div tabIndex={0} role="region" aria-label={label} className={cn("overflow-x-auto rounded-3xl border border-ink-200/70 bg-paper shadow-soft focus-visible:outline-2", className)}>
      <table className="w-full min-w-[40rem] text-sm">{children}</table>
    </div>
  );
}

const STATUS_TONE: Record<OrderStatus, "amber" | "green" | "red" | "neutral" | "dark"> = {
  received: "amber",
  confirmed: "neutral",
  preparing: "neutral",
  out_for_delivery: "dark",
  ready_for_pickup: "dark",
  delivered: "green",
  canceled: "red",
};
export function OrderStatusBadge({ status, label }: { status: OrderStatus; label: string }) {
  return <Badge tone={STATUS_TONE[status]}>{label}</Badge>;
}
export function PaymentBadge({ status, label }: { status: PaymentStatus; label: string }) {
  return <Badge tone={status === "paid" ? "green" : status === "failed" ? "red" : "outline"}>{label}</Badge>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-cream-400 px-4 py-8 text-center text-sm text-ink-500">{children}</p>;
}
