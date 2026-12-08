"use client";
import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import { whatsappLink, cn } from "@/lib/utils";

// O chat só é baixado quando está ligado no painel; desligado, não pesa nada na página.
const AssistantChat = dynamic(() => import("./assistant-chat").then((m) => m.AssistantChat), { ssr: false });

/**
 * Botões flutuantes (assistente com IA e WhatsApp) empilhados no canto.
 * Na página de produto sobem no celular para não cobrir a barra "Adicionar ao carrinho".
 */
export function FloatingActions({ whatsapp, assistant }: { whatsapp: string; assistant: boolean }) {
  const path = usePathname();
  const onProduct = /^\/cardapio\/[^/]+$/.test(path);
  if (!whatsapp && !assistant) return null;
  return (
    <div className={cn("fixed right-4 z-40 flex flex-col items-end gap-3 sm:right-6", onProduct ? "bottom-28 2xl:bottom-6" : "bottom-4 sm:bottom-6")}>
      {assistant && <AssistantChat />}
      {whatsapp && (
        <a
          href={whatsappLink(whatsapp, "Olá! Vim pelo site da Vila Fratelli.")}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Fale conosco pelo WhatsApp"
          className="group flex items-center gap-2 rounded-full bg-[#1f9d55] p-3.5 text-white shadow-lift transition-transform hover:-translate-y-0.5"
        >
          <svg viewBox="0 0 32 32" className="size-7" fill="currentColor" aria-hidden>
            <path d="M16.04 3C9 3 3.3 8.7 3.3 15.7c0 2.5.7 4.9 2 7L3 29l6.5-2.2a12.7 12.7 0 0 0 6.5 1.8h.01c7 0 12.7-5.7 12.7-12.7S23.04 3 16.04 3Zm0 23.2c-2 0-4-.6-5.7-1.6l-.4-.2-3.9 1.3 1.3-3.8-.3-.4a10.5 10.5 0 0 1-1.6-5.6c0-5.8 4.7-10.5 10.6-10.5 5.8 0 10.5 4.7 10.5 10.5 0 5.8-4.7 10.4-10.5 10.4Zm5.8-7.8c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2l-1 1.2c-.2.2-.4.2-.7.1-.3-.2-1.3-.5-2.5-1.6-.9-.8-1.6-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.5-.6.3-.5c.1-.2 0-.4 0-.5l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.8s1.2 3.2 1.4 3.4c.2.2 2.4 3.6 5.7 5 .8.4 1.4.6 1.9.7.8.3 1.5.2 2.1.1.6-.1 1.9-.8 2.2-1.5.3-.7.3-1.4.2-1.5-.1-.2-.3-.2-.6-.4Z" />
          </svg>
          <span className="hidden pr-1 text-sm font-semibold sm:group-hover:inline">WhatsApp</span>
        </a>
      )}
    </div>
  );
}
