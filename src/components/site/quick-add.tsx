"use client";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cart } from "@/lib/cart/store";

/** Produtos simples entram direto no carrinho; pizzas e combos abrem o personalizador. */
export function QuickAdd({ product }: { product: { id: string; slug: string; name: string; type: string; imageUrl: string | null; priceCents: number; needsChoice?: boolean } }) {
  const router = useRouter();
  const toast = useToast();
  if (product.type !== "simple" || product.needsChoice)
    return (
      <Button size="sm" onClick={() => router.push(`/cardapio/${product.slug}`)} aria-label={`Personalizar ${product.name}`}>
        Escolher
      </Button>
    );
  return (
    <Button
      size="sm"
      icon={<Plus className="size-4" />}
      aria-label={`Adicionar ${product.name} ao carrinho`}
      onClick={() => {
        cart.add({ productId: product.id, quantity: 1 }, { name: product.name, slug: product.slug, imageUrl: product.imageUrl, unitPriceCents: product.priceCents, summary: [] });
        toast({ tone: "success", title: `${product.name} adicionado`, action: { label: "Ver carrinho", href: "/carrinho" } });
      }}
    >
      Adicionar
    </Button>
  );
}
