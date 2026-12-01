"use client";
import { useEffect, useState } from "react";
import { BellPlus, BellRing, Smartphone } from "lucide-react";
import { pushKeyAction, removePushAction, savePushAction, testPushAction } from "@/app/admin/actions/auth";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

function b64ToUint8(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

type State = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on";

/** Liga as notificações de pedido novo neste celular/computador (funciona com o site fechado). */
export function PushToggle() {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  useEffect(() => {
    (async () => {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setState(ios && !standalone ? "ios-install" : "unsupported");
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, []);

  const enable = async () => {
    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setState(perm === "denied" ? "denied" : "off");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      const key = await pushKeyAction();
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(key) });
      const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
      const r = await savePushAction({ endpoint: json.endpoint, keys: json.keys });
      if (!r.ok) throw new Error("save");
      setState("on");
      toast({ tone: "success", title: "Notificações ligadas neste aparelho" });
    } catch {
      toast({ tone: "error", title: "Não foi possível ligar as notificações neste aparelho." });
    } finally {
      setBusy(false);
    }
  };
  const disable = async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await removePushAction(sub.endpoint);
        await sub.unsubscribe();
      }
      setState("off");
    } finally {
      setBusy(false);
    }
  };
  const test = async () => {
    const r = await testPushAction();
    toast({ tone: r.sent ? "success" : "error", title: r.sent ? "Aviso enviado — confira no aparelho" : "Nenhum aparelho recebeu" });
  };

  if (state === "loading") return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      {state === "on" ? (
        <>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-basil-50 px-3 py-1.5 font-semibold text-basil-700">
            <BellRing className="size-3.5" /> Notificações ligadas aqui
          </span>
          <Button variant="ghost" size="sm" onClick={test}>
            Enviar aviso agora
          </Button>
          <Button variant="ghost" size="sm" onClick={disable} loading={busy}>
            Desligar
          </Button>
        </>
      ) : state === "off" ? (
        <Button variant="secondary" size="sm" onClick={enable} loading={busy} icon={<BellPlus className="size-4" />}>
          Receber notificações neste aparelho
        </Button>
      ) : (
        <span className="inline-flex max-w-xs items-start gap-1.5 rounded-2xl bg-cream-100 px-3 py-2 text-ink-700">
          <Smartphone className="mt-0.5 size-3.5 shrink-0" />
          {state === "ios-install"
            ? "No iPhone: toque em Compartilhar → “Adicionar à Tela de Início”, abra o painel por esse ícone e ligue as notificações."
            : state === "denied"
              ? "As notificações foram bloqueadas neste navegador. Libere nas configurações do site (cadeado ao lado do endereço)."
              : "Este navegador não aceita notificações. Use o Chrome no Android ou no computador."}
        </span>
      )}
    </div>
  );
}
