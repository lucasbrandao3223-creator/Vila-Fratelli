"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { prepareReorder } from "@/app/(site)/pedido/reorder";
import { cart } from "@/lib/cart/store";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export function ReorderButton({ items, variant = "primary", label = "Repetir este pedido" }: { items: { config: unknown }[]; variant?: "primary" | "secondary"; label?: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  return (
    <Button
      variant={variant}
      loading={pending}
      icon={<RotateCcw className="size-4" />}
      onClick={() =>
        start(async () => {
          const r = await prepareReorder(items.map((i) => i.config));
          if (!r.lines.length) {
            toast({ tone: "error", title: "Itens indisponíveis", description: "Os itens deste pedido não estão mais disponíveis no cardápio." });
            return;
          }
          for (const l of r.lines) cart.add(l.config, l.snapshot);
          toast({ tone: r.unavailable ? "info" : "success", title: "Itens adicionados ao carrinho", description: r.unavailable ? `${r.unavailable} item(ns) não estão mais disponíveis e ficaram de fora. Preços atualizados.` : "Preços atualizados conforme o cardápio atual." });
          router.push("/carrinho");
        })
      }
    >
      {label}
    </Button>
  );
}
