import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Aparição suave ao rolar a página, feita só com CSS (classe `.reveal` em globals.css).
 * O conteúdo já chega visível do servidor: sem JavaScript para carregar antes de aparecer,
 * e navegadores sem suporte ao efeito (ou quem prefere menos movimento) simplesmente veem tudo parado.
 */
export function Reveal({ children, className, delay = 0, as: Tag = "div" }: { children: ReactNode; className?: string; delay?: number; as?: "div" | "section" | "li" }) {
  return (
    <Tag className={cn("reveal", className)} style={delay ? ({ "--reveal-delay": `${Math.min(delay / 20, 15)}%` } as CSSProperties) : undefined}>
      {children}
    </Tag>
  );
}
