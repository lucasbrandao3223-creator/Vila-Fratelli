import type { Metadata, Viewport } from "next";
import { Fraunces, Manrope } from "next/font/google";
import { ToastProvider } from "@/components/ui/toast";
import { getSettings } from "@/lib/services/settings";
import { parseSettings } from "@/lib/settings-schema";
import { SITE_URL } from "@/lib/env";
import { defaultDescription, defaultKeywords } from "@/lib/seo";
import "./globals.css";

const display = Fraunces({ subsets: ["latin"], variable: "--font-display-face", axes: ["opsz"], display: "swap", preload: false });
const body = Manrope({ subsets: ["latin"], variable: "--font-body", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  // Sem banco (ex.: build em CI), usa os padrões em vez de quebrar a página
  const s = await getSettings().catch(() => parseSettings({}));
  const title = s.seo.title || `${s.store.name} — ${s.store.slogan}`;
  const description = s.seo.description || defaultDescription(s);
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: title, template: `%s | ${s.store.shortName}` },
    description,
    keywords: s.seo.keywords ? s.seo.keywords.split(",").map((k) => k.trim()) : defaultKeywords(s),
    applicationName: s.store.name,
    // Sem título/descrição aqui: cada página usa o próprio <title> e descrição na prévia das redes sociais
    // (o Next substitui o openGraph inteiro de uma página, então um título fixo aqui apareceria em todas).
    openGraph: { type: "website", locale: "pt_BR", siteName: s.store.name, images: [{ url: "/images/og-default.jpg", width: 1200, height: 630, alt: s.store.name }] },
    twitter: { card: "summary_large_image", images: ["/images/og-default.jpg"] },
    verification: s.analytics.googleSiteVerification ? { google: s.analytics.googleSiteVerification } : undefined,
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = { themeColor: "#c0262f", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${body.variable}`}>
      <body className="min-h-dvh">
        <a href="#conteudo" className="sr-only z-[200] rounded-full bg-rosso-500 px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
          Pular para o conteúdo
        </a>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
