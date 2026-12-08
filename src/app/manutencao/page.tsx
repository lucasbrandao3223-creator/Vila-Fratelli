import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSettings } from "@/lib/services/settings";
import { Logo } from "@/components/ui/logo";
import { whatsappLink, formatPhone } from "@/lib/utils";
import { siteWhatsapp } from "@/lib/settings-schema";

export const metadata: Metadata = { title: "Voltamos já", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function MaintenancePage() {
  const s = await getSettings();
  if (!s.maintenance.enabled) redirect("/");
  return (
    <main id="conteudo" className="grid min-h-dvh place-items-center bg-cream-50 px-6 text-center">
      <div className="max-w-lg">
        <Logo className="justify-center" />
        <h1 className="mt-10 text-4xl font-semibold text-ink-900">Estamos preparando algo especial</h1>
        <p className="mt-4 text-lg text-ink-600">{s.maintenance.message || "O site está em manutenção por alguns instantes. Volte em breve!"}</p>
        {siteWhatsapp(s) && (
          <a href={whatsappLink(siteWhatsapp(s))} className="mt-8 inline-block rounded-full bg-rosso-500 px-6 py-3 font-semibold text-white hover:bg-rosso-600">
            Pedir pelo WhatsApp {formatPhone(siteWhatsapp(s))}
          </a>
        )}
      </div>
    </main>
  );
}
