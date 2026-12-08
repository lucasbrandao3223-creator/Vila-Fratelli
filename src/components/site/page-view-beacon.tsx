"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Conta a visita de cada página para o painel (sem cookies; respeita o "não rastrear" do navegador). */
export function PageViewBeacon() {
  const path = usePathname();
  useEffect(() => {
    if (!path || navigator.doNotTrack === "1") return;
    const body = JSON.stringify({ p: path });
    try {
      if (!navigator.sendBeacon?.("/api/v", new Blob([body], { type: "application/json" }))) {
        void fetch("/api/v", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
      }
    } catch {}
  }, [path]);
  return null;
}
