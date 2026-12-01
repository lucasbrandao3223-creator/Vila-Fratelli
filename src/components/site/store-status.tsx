import { cn } from "@/lib/utils";

/** Sem horários cadastrados, não dizemos "Aberto agora" (seria afirmar que abre 24 h): só que recebe pedidos. */
export function StoreStatusPill({ open, label, className, hoursConfigured = true }: { open: boolean; label?: string; className?: string; hoursConfigured?: boolean }) {
  const text = !hoursConfigured ? (open ? "Recebendo pedidos online" : "Fechado agora") : (label ?? (open ? "Aberto agora" : "Fechado agora"));
  return (
    <span className={cn("inline-flex w-fit items-center gap-2 rounded-full border bg-paper/90 px-3 py-1.5 text-xs font-semibold", open ? "border-basil-600/25 text-basil-700" : "border-ink-200 text-ink-600", className)}>
      <span className="relative flex size-2">
        {open && <span className="absolute inline-flex size-full animate-ping rounded-full bg-basil-600 opacity-50" />}
        <span className={cn("relative inline-flex size-2 rounded-full", open ? "bg-basil-600" : "bg-ink-400")} />
      </span>
      {text}
    </span>
  );
}
