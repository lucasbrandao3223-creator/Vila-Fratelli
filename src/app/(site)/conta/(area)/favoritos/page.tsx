import type { Metadata } from "next";
import { Heart } from "lucide-react";
import { requireCustomer } from "@/lib/auth/session";
import { favoriteProductIds } from "@/lib/services/customers";
import { getCatalog } from "@/lib/services/catalog";
import { ProductCard } from "@/components/site/product-card";
import { EmptyState } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";

export const metadata: Metadata = { title: "Favoritos", robots: { index: false } };

export default async function FavoritesPage() {
  const user = await requireCustomer("/conta/favoritos");
  const [ids, catalog] = await Promise.all([favoriteProductIds(user.id), getCatalog()]);
  const products = catalog.products.filter((p) => ids.includes(p.id));
  return (
    <div>
      <h2 className="mb-5 text-2xl font-semibold text-ink-900">Sabores favoritos</h2>
      {products.length ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {products.map((p) => (
            <ProductCard key={p.id} p={p} showCategory />
          ))}
        </div>
      ) : (
        <EmptyState icon={<Heart className="size-7" />} title="Nenhum favorito ainda" description="Toque no coração na página de um produto para salvá-lo aqui." action={<LinkButton href="/cardapio">Explorar cardápio</LinkButton>} />
      )}
    </div>
  );
}
