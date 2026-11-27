import type { Metadata } from "next";
import { Receipt } from "lucide-react";
import { requireCustomer } from "@/lib/auth/session";
import { userOrders } from "@/lib/services/customers";
import { getSettings } from "@/lib/services/settings";
import { OrderCard } from "../order-card";
import { EmptyState } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";

export const metadata: Metadata = { title: "Meus pedidos", robots: { index: false } };

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ favoritos?: string }> }) {
  const user = await requireCustomer("/conta/pedidos");
  const [all, s, sp] = await Promise.all([userOrders(user.id), getSettings(), searchParams]);
  const orders = sp.favoritos ? all.filter((o) => o.isFavorite) : all;
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold text-ink-900">Meus pedidos</h2>
        <div className="flex gap-2 text-sm">
          <LinkButton href="/conta/pedidos" variant={sp.favoritos ? "ghost" : "subtle"} size="sm">Todos</LinkButton>
          <LinkButton href="/conta/pedidos?favoritos=1" variant={sp.favoritos ? "subtle" : "ghost"} size="sm">★ Favoritos</LinkButton>
        </div>
      </div>
      {orders.length ? (
        <div className="space-y-4">
          {orders.map((o) => (
            <OrderCard key={o.id} o={o} tz={s.timezone} />
          ))}
        </div>
      ) : (
        <EmptyState icon={<Receipt className="size-7" />} title={sp.favoritos ? "Nenhum pedido favorito" : "Nenhum pedido ainda"} description={sp.favoritos ? "Toque na estrela de um pedido para encontrá-lo rápido aqui." : undefined} action={<LinkButton href="/cardapio">Fazer um pedido</LinkButton>} />
      )}
    </div>
  );
}
