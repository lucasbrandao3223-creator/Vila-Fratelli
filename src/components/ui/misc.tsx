import type { ReactNode } from "react";
import { cn, formatMoney } from "@/lib/utils";

export function Badge({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "red" | "green" | "amber" | "dark" | "outline"; className?: string }) {
  const tones = {
    neutral: "bg-cream-200 text-ink-700",
    red: "bg-rosso-50 text-rosso-700 ring-1 ring-rosso-100",
    green: "bg-basil-50 text-basil-700",
    amber: "bg-[#fbf0dc] text-[#8a5a12]",
    dark: "bg-ink-900 text-cream-50",
    outline: "ring-1 ring-ink-200 text-ink-600 bg-paper",
  };
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", tones[tone], className)}>{children}</span>;
}

export function Price({ cents, original, className, size = "md" }: { cents: number; original?: number | null; className?: string; size?: "sm" | "md" | "lg" }) {
  const s = { sm: "text-sm", md: "text-base", lg: "text-2xl" }[size];
  return (
    <span className={cn("inline-flex items-baseline gap-2", className)}>
      {original && original > cents ? <s className="text-xs text-ink-400">{formatMoney(original)}</s> : null}
      <span className={cn("font-bold tabular-nums text-ink-900", s, !!original && original > cents && "text-rosso-600")}>{formatMoney(cents)}</span>
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} aria-hidden />;
}

export function EmptyState({ icon, title, description, action, className }: { icon?: ReactNode; title: string; description?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center rounded-3xl border border-dashed border-cream-400 bg-paper/60 px-6 py-14 text-center", className)}>
      {icon && <div className="mb-4 grid size-16 place-items-center rounded-full bg-cream-200 text-rosso-500">{icon}</div>}
      <h2 className="text-xl font-semibold text-ink-900">{title}</h2>
      {description && <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-500">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function Alert({ tone = "info", title, children, className }: { tone?: "info" | "error" | "success" | "warning"; title?: string; children?: ReactNode; className?: string }) {
  const tones = {
    info: "bg-cream-100 border-cream-300 text-ink-800",
    error: "bg-rosso-50 border-rosso-200 text-rosso-800",
    success: "bg-basil-50 border-basil-600/30 text-basil-700",
    warning: "bg-[#fbf3e2] border-[#ecd3a1] text-[#7a4f0e]",
  };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("rounded-2xl border px-4 py-3 text-sm", tones[tone], className)}>
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className={cn(title && "mt-0.5", "leading-relaxed")}>{children}</div>}
    </div>
  );
}

export function Stars({ value, className, size = 16 }: { value: number; className?: string; size?: number }) {
  return (
    <span className={cn("inline-flex gap-0.5 text-amber-500", className)} aria-label={`${value} de 5 estrelas`} role="img">
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" fill={i <= Math.round(value) ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" strokeLinejoin="round" />
        </svg>
      ))}
    </span>
  );
}

export function SectionHeading({ eyebrow, title, description, align = "left", action, className }: { eyebrow?: string; title: ReactNode; description?: ReactNode; align?: "left" | "center"; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-8 flex flex-col gap-4 md:mb-10", align === "center" ? "items-center text-center" : "md:flex-row md:items-end md:justify-between", className)}>
      <div className={cn(align === "center" && "flex flex-col items-center")}>
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <h2 className="text-3xl leading-[1.1] font-semibold text-ink-900 sm:text-4xl">{title}</h2>
        {description && <p className={cn("mt-3 max-w-xl text-base leading-relaxed text-ink-600", align === "center" && "mx-auto")}>{description}</p>}
      </div>
      {action}
    </div>
  );
}
