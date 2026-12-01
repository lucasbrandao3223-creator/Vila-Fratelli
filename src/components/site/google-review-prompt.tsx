"use client";
import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { buttonClass } from "@/components/ui/button";

/**
 * Convite para repetir a avaliação no Google. O Google não permite publicar em nome do cliente,
 * então copiamos o comentário para a área de transferência e abrimos a página de avaliação.
 * Mostrado para qualquer nota (pedir avaliação só a quem gostou é proibido pelas regras do Google).
 */
export function GoogleReviewPrompt({ url, comment, direct = true }: { url: string; comment?: string | null; direct?: boolean }) {
  const [copied, setCopied] = useState(false);
  const open = async () => {
    if (comment) {
      try {
        await navigator.clipboard.writeText(comment);
        setCopied(true);
      } catch {
        /* sem permissão para copiar: o cliente digita lá */
      }
    }
  };
  return (
    <div className="mt-4 rounded-2xl border border-ink-200 bg-cream-50 p-4">
      <p className="font-semibold text-ink-900">Quer publicar sua avaliação também no Google?</p>
      <p className="mt-1 text-sm text-ink-600">
        Leva menos de um minuto e ajuda outras pessoas a conhecer a pizzaria.
        {comment ? " Ao tocar no botão, copiamos seu comentário: lá no Google é só colar e escolher as estrelas." : " Lá no Google, é só escolher as estrelas e escrever."}
        {!direct && " No Google Maps, toque em “Avaliações” e depois em “Escrever uma avaliação”."}
      </p>
      <a href={url} target="_blank" rel="noopener noreferrer" onClick={open} className={`${buttonClass("secondary", "sm")} mt-3`}>
        Avaliar no Google <ExternalLink className="size-4" aria-hidden />
        <span className="sr-only">(abre em nova aba)</span>
      </a>
      {copied && (
        <p className="mt-2 text-sm text-basil-700" role="status">
          Comentário copiado. No Google, toque no campo de texto e cole.
        </p>
      )}
    </div>
  );
}
