"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChefHat, ClipboardCheck, PackageCheck, Bike, Store, Inbox, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS: Record<string, typeof Check> = { received: Inbox, confirmed: ClipboardCheck, preparing: ChefHat, out_for_delivery: Bike, ready_for_pickup: Store, delivered: PackageCheck };

/**
 * Linha do tempo do pedido com atualização automática: consulta o status a cada 10 s
 * (pausa quando a aba está em segundo plano) e recarrega a página quando muda.
 */
export function OrderTracker({ token, status, flow, labels, times }: { token: string; status: string; flow: string[]; labels: Record<string, string>; times: Record<string, string> }) {
  const router = useRouter();
  const [live, setLive] = useState(status);
  const current = useRef(status);
  const final = live === "delivered" || live === "canceled";

  useEffect(() => {
    current.current = status;
    setLive(status); // eslint-disable-line react-hooks/set-state-in-effect
  }, [status]);

  useEffect(() => {
    if (final) return;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (document.visibilityState === "visible") {
        try {
          const r = await fetch(`/api/orders/${token}`, { cache: "no-store" });
          const d = await r.json();
          if (d.ok && d.status !== current.current) {
            current.current = d.status;
            setLive(d.status);
            router.refresh();
          }
        } catch {
          /* rede instável: tenta no próximo ciclo */
        }
      }
      timer = setTimeout(tick, 10_000);
    };
    timer = setTimeout(tick, 10_000);
    return () => clearTimeout(timer);
  }, [token, final, router]);

  if (live === "canceled")
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-rosso-50 p-5 text-rosso-700">
        <XCircle className="size-6" />
        <p className="font-semibold">Pedido cancelado</p>
      </div>
    );

  const idx = flow.indexOf(live);
  return (
    <ol className="relative" aria-label="Andamento do pedido">
      {flow.map((s, i) => {
        const Icon = ICONS[s] ?? Check;
        const done = i < idx || (i === idx && s === "delivered");
        const active = i === idx && s !== "delivered";
        return (
          <li key={s} className="relative flex gap-4 pb-7 last:pb-0">
            {i < flow.length - 1 && <span className={cn("absolute top-11 left-[1.3rem] h-[calc(100%-2.75rem)] w-0.5", i < idx ? "bg-rosso-500" : "bg-ink-200")} aria-hidden />}
            <span className={cn("relative z-10 grid size-11 shrink-0 place-items-center rounded-full border-2 transition-colors", done ? "border-rosso-500 bg-rosso-500 text-white" : active ? "border-rosso-500 bg-paper text-rosso-500" : "border-ink-200 bg-paper text-ink-300")}>
              {active && <span className="absolute inset-0 animate-ping rounded-full border-2 border-rosso-300" aria-hidden />}
              <Icon className="size-5" />
            </span>
            <div className="pt-2">
              <p className={cn("font-semibold", i <= idx ? "text-ink-900" : "text-ink-400")}>
                {labels[s]}
                {active && <span className="sr-only"> (etapa atual)</span>}
              </p>
              {times[s] && <p className="text-sm text-ink-500">{times[s]}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
