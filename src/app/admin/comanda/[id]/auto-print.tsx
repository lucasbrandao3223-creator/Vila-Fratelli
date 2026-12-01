"use client";
import { useEffect } from "react";
import { Printer } from "lucide-react";

/** Abre a janela de impressão sozinha (?auto=1) e oferece o botão para imprimir de novo. */
export function AutoPrint({ auto }: { auto: boolean }) {
  useEffect(() => {
    if (auto) window.setTimeout(() => window.print(), 300);
  }, [auto]);
  return (
    <div className="no-print mx-auto mb-4 flex max-w-[80mm] gap-2">
      <button type="button" onClick={() => window.print()} className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-rosso-500 px-4 py-2 text-sm font-semibold text-white">
        <Printer className="size-4" /> Imprimir
      </button>
      <button type="button" onClick={() => window.close()} className="rounded-full border border-ink-200 bg-white px-4 py-2 text-sm font-semibold">
        Fechar
      </button>
    </div>
  );
}
