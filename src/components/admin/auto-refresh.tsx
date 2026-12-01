"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BellRing, RefreshCw } from "lucide-react";

/** "Ding-dong" curto (sem arquivo de áudio). */
function chime(times = 1) {
  try {
    const ctx = new AudioContext();
    for (let r = 0; r < times; r++)
      [988, 740].forEach((f, i) => {
        const t = ctx.currentTime + r * 0.9 + i * 0.28;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "sine";
        o.frequency.value = f;
        o.connect(g);
        g.connect(ctx.destination);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
        o.start(t);
        o.stop(t + 0.55);
      });
  } catch {}
}

/** Atualiza a lista periodicamente e avisa (som + título da aba) quando chegam pedidos novos. */
export function AutoRefresh({ latest, seconds = 20 }: { latest: number; seconds?: number }) {
  const router = useRouter();
  const [on, setOn] = useState(true);
  const [sound, setSoundState] = useState(false);
  // lembra a escolha do som neste aparelho (cozinha não precisa ativar toda vez)
  useEffect(() => {
    try {
      if (localStorage.getItem("vf_admin_sound") === "1") setSoundState(true); // eslint-disable-line react-hooks/set-state-in-effect
    } catch {}
  }, []);
  const setSound = (fn: (v: boolean) => boolean) => {
    const next = fn(sound);
    setSoundState(next);
    try {
      localStorage.setItem("vf_admin_sound", next ? "1" : "0");
    } catch {}
    if (next) chime(); // confirma que o som funciona (e libera o áudio no navegador)
  };
  const prev = useRef(latest);
  useEffect(() => {
    if (latest > prev.current) {
      if (sound) chime(3);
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
