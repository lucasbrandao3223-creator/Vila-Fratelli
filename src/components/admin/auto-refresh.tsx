"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BellRing, RefreshCw } from "lucide-react";

/** Atualiza a lista periodicamente e avisa (som + título da aba) quando chegam pedidos novos. */
export function AutoRefresh({ latest, seconds = 20 }: { latest: number; seconds?: number }) {
  const router = useRouter();
  const [on, setOn] = useState(true);
  const [sound, setSound] = useState(false);
  const prev = useRef(latest);
  useEffect(() => {
    if (latest > prev.current) {
      if (sound) {
        try {
          const ctx = new AudioContext();
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.connect(g);
          g.connect(ctx.destination);
          o.frequency.value = 880;
          g.gain.setValueAtTime(0.2, ctx.currentTime);
          g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
          o.start();
          o.stop(ctx.currentTime + 0.6);
        } catch {}
      }
      document.title = "🔔 Novo pedido! | Painel";
    }
    prev.current = latest;
  }, [latest, sound]);
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => document.visibilityState === "visible" && router.refresh(), seconds * 1000);
    const reset = () => document.visibilityState === "visible" && (document.title = document.title.replace("🔔 Novo pedido! | ", ""));
    document.addEventListener("visibilitychange", reset);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", reset);
    };
  }, [on, seconds, router]);
  return (
    <div className="flex items-center gap-2 text-xs">
      <button onClick={() => setOn((v) => !v)} className="inline-flex items-center gap-1.5 rounded-full border border-ink-200 bg-paper px-3 py-1.5 font-semibold text-ink-700" aria-pressed={on}>
        <RefreshCw className={on ? "size-3.5 animate-spin [animation-duration:3s]" : "size-3.5"} /> {on ? `Atualizando a cada ${seconds}s` : "Atualização pausada"}
      </button>
      <button onClick={() => setSound((v) => !v)} className="inline-flex items-center gap-1.5 rounded-full border border-ink-200 bg-paper px-3 py-1.5 font-semibold text-ink-700" aria-pressed={sound}>
        <BellRing className="size-3.5" /> {sound ? "Som ligado" : "Ativar som"}
      </button>
    </div>
  );
}
