import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { FloatingActions } from "@/components/site/floating-actions";
import { assistantEnabled } from "@/lib/services/assistant";
import { Analytics } from "@/components/site/analytics";
import { PageViewBeacon } from "@/components/site/page-view-beacon";
import { getSettings } from "@/lib/services/settings";
import { getCurrentUser } from "@/lib/auth/session";
import { isStaff } from "@/lib/auth/permissions";
import { siteWhatsapp } from "@/lib/settings-schema";

// Todo o site depende de dados ao vivo (cardápio, preços, horários, sessão): sempre renderizado na hora,
// nunca durante o build (o build não precisa nem deve acessar o banco).
export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [s, user] = await Promise.all([getSettings(), getCurrentUser()]);
  // Modo manutenção: equipe continua vendo o site para conferir alterações
  if (s.maintenance.enabled && !isStaff(user?.role)) redirect("/manutencao");
  return (
    <>
      {s.maintenance.enabled && (
        <div className="bg-ink-900 px-4 py-2 text-center text-xs font-semibold text-cream-100">Modo manutenção ativo — apenas a equipe está vendo o site.</div>
      )}
      {s.meta.demoData && (
        <div role="note" className="bg-[#fbf0dc] px-4 py-2 text-center text-xs font-semibold text-[#6b4510]">
          Site em preparação: produtos, preços, bairros e promoções ainda são exemplos e serão confirmados pela pizzaria.
        </div>
      )}
      <SiteHeader />
      <main id="conteudo">{children}</main>
      <SiteFooter />
      <FloatingActions whatsapp={siteWhatsapp(s)} assistant={await assistantEnabled(s)} />
      {!isStaff(user?.role) && <PageViewBeacon />}
      <Analytics ga4Id={s.analytics.ga4Id} gtmId={s.analytics.gtmId} metaPixelId={s.analytics.metaPixelId} />
    </>
  );
}
