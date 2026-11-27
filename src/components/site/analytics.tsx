"use client";
import Script from "next/script";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

const KEY = "vf_consent_v1";
let memory: "granted" | "denied" | null = null;
const listeners = new Set<() => void>();
function subscribe(l: () => void) {
  listeners.add(l);
  window.addEventListener("storage", l);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", l);
  };
}
function readConsent(): "granted" | "denied" | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "granted" || v === "denied" ? v : memory;
  } catch {
    return memory;
  }
}

/**
 * Ferramentas de análise e publicidade só são carregadas após consentimento (LGPD).
 * Nada é exibido se nenhuma ferramenta estiver configurada no painel.
 */
export function Analytics({ ga4Id, gtmId, metaPixelId }: { ga4Id?: string; gtmId?: string; metaPixelId?: string }) {
  const configured = !!(ga4Id || gtmId || metaPixelId);
  const consent = useSyncExternalStore(subscribe, readConsent, () => "loading" as const);
  if (!configured || consent === "loading") return null;
  const decide = (v: "granted" | "denied") => {
    try {
      localStorage.setItem(KEY, v);
    } catch {}
    memory = v;
    listeners.forEach((l) => l());
  };
  const safe = (s: string) => s.replace(/[^A-Za-z0-9-]/g, "");
  return (
    <>
      {consent === null && (
        <div role="dialog" aria-label="Preferências de cookies" className="fixed inset-x-3 bottom-3 z-[90] mx-auto max-w-2xl animate-fade-up rounded-3xl border border-ink-200 bg-paper p-5 shadow-lift sm:flex sm:items-center sm:gap-5">
          <p className="text-sm leading-relaxed text-ink-700">
            Usamos cookies de medição para entender como o site é usado e melhorar sua experiência. Cookies essenciais (como o carrinho) funcionam sempre.{" "}
            <Link href="/privacidade" className="font-semibold text-rosso-600 underline-offset-4 hover:underline">
              Saiba mais
            </Link>
          </p>
          <div className="mt-4 flex shrink-0 gap-2 sm:mt-0">
            <Button variant="ghost" size="sm" onClick={() => decide("denied")}>
              Recusar
            </Button>
            <Button size="sm" onClick={() => decide("granted")}>
              Aceitar
            </Button>
          </div>
        </div>
      )}
      {consent === "granted" && (
        <>
          {ga4Id && (
            <>
              <Script src={`https://www.googletagmanager.com/gtag/js?id=${safe(ga4Id)}`} strategy="afterInteractive" />
              <Script id="ga4" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${safe(ga4Id)}',{anonymize_ip:true});`}</Script>
            </>
          )}
          {gtmId && (
            <Script id="gtm" strategy="afterInteractive">{`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${safe(gtmId)}');`}</Script>
          )}
          {metaPixelId && (
            <Script id="meta-pixel" strategy="afterInteractive">{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${safe(metaPixelId)}');fbq('track','PageView');`}</Script>
          )}
        </>
      )}
    </>
  );
}
