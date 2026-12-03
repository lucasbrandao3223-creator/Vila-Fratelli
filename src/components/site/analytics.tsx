"use client";
import Script from "next/script";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/field";

/**
 * Aviso e preferências de cookies (LGPD).
 * - Cookies essenciais (sessão, carrinho) não dependem de consentimento.
 * - Medição (Google Analytics / Tag Manager) e publicidade (Meta Pixel) só carregam após o aceite,
 *   cada categoria separadamente. A escolha pode ser alterada a qualquer momento pelo rodapé.
 * - Sem nenhuma ferramenta configurada no painel, mostra só um aviso informativo ("Entendi"): o site usa apenas cookies essenciais.
 */
export type Consent = { analytics: boolean; marketing: boolean };

const KEY = "vf_consent_v2";
const OLD_KEY = "vf_consent_v1";
const OPEN_EVENT = "vf:cookie-preferences";
let memory: string | null = null;
const listeners = new Set<() => void>();

function subscribe(l: () => void) {
  listeners.add(l);
  window.addEventListener("storage", l);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", l);
  };
}
function readRaw(): string | null {
  try {
    const v = localStorage.getItem(KEY);
    if (v) return v;
    const old = localStorage.getItem(OLD_KEY); // versão anterior: aceitar/recusar tudo
    if (old === "granted") return "a1m1";
    if (old === "denied") return "a0m0";
    return memory;
  } catch {
    return memory;
  }
}
function parse(raw: string | null): Consent | null {
  const m = raw?.match(/^a([01])m([01])$/);
  return m ? { analytics: m[1] === "1", marketing: m[2] === "1" } : null;
}
/** Ciência do aviso quando só há cookies essenciais. Não vale como consentimento: se ferramentas forem ligadas depois, o aviso completo aparece. */
const NOTICE_SEEN = "seen";
function saveRaw(raw: string) {
  try {
    localStorage.setItem(KEY, raw);
  } catch {}
  memory = raw;
  listeners.forEach((l) => l());
}
function save(c: Consent) {
  const raw = `a${c.analytics ? 1 : 0}m${c.marketing ? 1 : 0}`;
  const before = parse(readRaw());
  try {
    localStorage.setItem(KEY, raw);
    localStorage.removeItem(OLD_KEY);
  } catch {}
  memory = raw;
  listeners.forEach((l) => l());
  // Scripts já carregados não "descarregam": ao retirar um consentimento, recarrega a página sem eles.
  if (before && ((before.analytics && !c.analytics) || (before.marketing && !c.marketing))) window.location.reload();
}

/** Botão do rodapé para rever a escolha. */
export function CookiePreferencesButton({ className }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}>
      Preferências de cookies
    </button>
  );
}

export function Analytics({ ga4Id, gtmId, metaPixelId }: { ga4Id?: string; gtmId?: string; metaPixelId?: string }) {
  const hasAnalytics = !!(ga4Id || gtmId);
  const hasMarketing = !!metaPixelId;
  const raw = useSyncExternalStore(subscribe, readRaw, () => "loading");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Consent>({ analytics: false, marketing: false });
  // abre o painel quando o botão "Preferências de cookies" do rodapé é usado
  useEffect(() => {
    const open = () => {
      setDraft(parse(readRaw()) ?? { analytics: false, marketing: false });
      setEditing(true);
    };
    window.addEventListener(OPEN_EVENT, open);
    return () => window.removeEventListener(OPEN_EVENT, open);
  }, []);
  if (raw === "loading") return null;
  if (!hasAnalytics && !hasMarketing) {
    if (!editing && raw !== null) return null;
    return (
      <div role="dialog" aria-label="Aviso de cookies" className="fixed inset-x-3 bottom-3 z-[90] mx-auto flex max-w-2xl animate-fade-up items-center gap-3 rounded-2xl border border-ink-200 bg-paper py-2.5 pr-2.5 pl-4 shadow-lift">
        <p className="text-xs leading-snug text-ink-700 sm:text-sm">
          Usamos apenas cookies essenciais (carrinho e login), sem propaganda nem rastreamento.{" "}
          <Link href="/cookies" className="font-semibold whitespace-nowrap text-rosso-600 underline underline-offset-4">
            Política de cookies
          </Link>
        </p>
        <div className="shrink-0">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setEditing(false);
              saveRaw(NOTICE_SEEN);
            }}
          >
            Entendi
          </Button>
        </div>
      </div>
    );
  }
  const consent = parse(raw);
  const showBanner = editing || consent === null;
  const decide = (c: Consent) => {
    setEditing(false);
    save(c);
  };
  const safe = (s: string) => s.replace(/[^A-Za-z0-9-]/g, "");

  return (
    <>
      {showBanner && (
        <div role="dialog" aria-label="Preferências de cookies" className="fixed inset-x-3 bottom-3 z-[90] mx-auto max-w-2xl animate-fade-up rounded-3xl border border-ink-200 bg-paper p-5 shadow-lift">
          <p className="text-sm leading-relaxed text-ink-700">
            Usamos cookies essenciais para o site funcionar (carrinho e login). Com a sua permissão, também usamos cookies{" "}
            {hasAnalytics && "de medição, para entender como o site é usado"}
            {hasAnalytics && hasMarketing && " e "}
            {hasMarketing && "de publicidade, para mostrar anúncios mais relevantes"}.{" "}
            <Link href="/cookies" className="font-semibold text-rosso-600 underline underline-offset-4">
              Política de cookies
            </Link>
          </p>
          {editing && (
            <div className="mt-4 space-y-3 rounded-2xl bg-cream-50 p-4">
              <Checkbox label="Essenciais" description="Carrinho, login e segurança. Sempre ativos." checked disabled readOnly />
              {hasAnalytics && (
                <Checkbox label="Medição" description="Google Analytics / Tag Manager: visitas e páginas mais vistas." checked={draft.analytics} onChange={(e) => setDraft({ ...draft, analytics: e.target.checked })} />
              )}
              {hasMarketing && (
                <Checkbox label="Publicidade" description="Meta Pixel (Facebook/Instagram): medir e direcionar anúncios." checked={draft.marketing} onChange={(e) => setDraft({ ...draft, marketing: e.target.checked })} />
              )}
            </div>
          )}
          {/* Recusar tem o mesmo destaque que aceitar (orientação da ANPD) */}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => decide({ analytics: false, marketing: false })}>
              Recusar
            </Button>
            {editing ? (
              <Button variant="secondary" size="sm" onClick={() => decide(draft)}>
                Salvar escolhas
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setDraft(consent ?? { analytics: false, marketing: false });
                  setEditing(true);
                }}
              >
                Personalizar
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={() => decide({ analytics: true, marketing: true })}>
              Aceitar todos
            </Button>
          </div>
        </div>
      )}
      {consent?.analytics && ga4Id && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${safe(ga4Id)}`} strategy="afterInteractive" />
          <Script id="ga4" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${safe(ga4Id)}',{anonymize_ip:true});`}</Script>
        </>
      )}
      {consent?.analytics && gtmId && (
        <Script id="gtm" strategy="afterInteractive">{`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${safe(gtmId)}');`}</Script>
      )}
      {consent?.marketing && metaPixelId && (
        <Script id="meta-pixel" strategy="afterInteractive">{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${safe(metaPixelId)}');fbq('track','PageView');`}</Script>
      )}
    </>
  );
}
