"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { toggleFavoriteAction } from "@/app/(site)/conta/actions";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

export function FavoriteButton({ productId, initial, loggedIn }: { productId: string; initial: boolean; loggedIn: boolean }) {
  const [fav, setFav] = useState(initial);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  return (
    <button
      type="button"
      aria-pressed={fav}
      aria-label={fav ? "Remover dos favoritos" : "Adicionar aos favoritos"}
      disabled={pending}
      onClick={() => {
        if (!loggedIn) {
          toast({ tone: "info", title: "Entre para salvar favoritos", action: { label: "Entrar", href: `/conta/entrar?next=${encodeURIComponent(window.location.pathname)}` } });
          return;
        }
        const next = !fav;
        setFav(next);
        start(async () => {
          const r = await toggleFavoriteAction(productId);
          if (!r.ok) {
            setFav(!next);
            toast({ tone: "error", title: r.error ?? "Erro ao favoritar." });
          } else router.refresh();
        });
      }}
      className={cn("grid size-11 place-items-center rounded-full bg-paper/95 shadow-soft transition-transform hover:scale-105", fav ? "text-rosso-500" : "text-ink-600")}
    >
      <Heart className="size-5" fill={fav ? "currentColor" : "none"} />
    </button>
  );
}
