"use client";
import { useEffect, useRef, useState } from "react";
import { Printer } from "lucide-react";

const KEY = "vf_autoprint";
const LAST = "vf_autoprint_last";
const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {}
};

/**
 * Impressão automática da comanda quando chega pedido novo (nesta tela da cozinha).
 * Para imprimir sem a janela de confirmação, abra o Chrome do computador da cozinha com --kiosk-printing.
 */
export function KitchenAutoPrint({ orders }: { orders: { id: string; number: number }[] }) {
  const [mode, setMode] = useState<"off" | "cozinha" | "completa">("off");
  const frame = useRef<HTMLIFrameElement>(null);
  const queue = useRef<{ id: string; number: number }[]>([]);
  const busy = useRef(false);

  useEffect(() => {
    const m = read(KEY);
    if (m === "cozinha" || m === "completa") setMode(m); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  const printNext = () => {
    const next = queue.current.shift();
    if (!next || !frame.current) {
      busy.current = false;
      return;
    }
    busy.current = true;
    write(LAST, String(Math.max(Number(read(LAST) ?? 0), next.number)));
    frame.current.src = `/admin/comanda/${next.id}?${mode === "cozinha" ? "via=cozinha&" : ""}auto=1`;
    // dá tempo de imprimir antes da próxima
    window.setTimeout(printNext, 6000);
  };

  useEffect(() => {
    if (mode === "off") return;
    const last = Number(read(LAST) ?? 0);
    const fresh = orders.filter((o) => o.number > last && !queue.current.some((q) => q.id === o.id)).sort((a, b) => a.number - b.number);
    if (!fresh.length) return;
    queue.current.push(...fresh);
    if (!busy.current) printNext();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, mode]);

  const change = (m: "off" | "cozinha" | "completa") => {
    setMode(m);
    write(KEY, m);
    // ao ligar, não imprime os pedidos que já estavam na tela
    if (m !== "off") write(LAST, String(Math.max(Number(read(LAST) ?? 0), ...orders.map((o) => o.number), 0)));
  };

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <label className="inline-flex items-center gap-1.5 rounded-full border border-ink-200 bg-paper px-3 py-1.5 font-semibold text-ink-700">
        <Printer className="size-3.5" aria-hidden /> Imprimir pedido novo:
        <select value={mode} onChange={(e) => change(e.target.value as "off" | "cozinha" | "completa")} className="bg-transparent font-semibold text-ink-900 outline-none" aria-label="Impressão automática">
          <option value="off">desligado</option>
          <option value="cozinha">via da cozinha</option>
          <option value="completa">comanda completa</option>
        </select>
      </label>
      <iframe ref={frame} title="Impressão da comanda" className="pointer-events-none fixed -left-[9999px] h-px w-px opacity-0" aria-hidden tabIndex={-1} />
    </div>
  );
}
