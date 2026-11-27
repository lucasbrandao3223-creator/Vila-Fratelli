import type { Metadata } from "next";
import Link from "next/link";
import { requireCustomer } from "@/lib/auth/session";
import { customerStats, userOrders } from "@/lib/services/customers";
import { getBalance } from "@/lib/services/loyalty";
import { getSettings } from "@/lib/services/settings";
import { OrderCard } from "./order-card";
import { EmptyState } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { formatMoney } from "@/lib/utils";
import { Receipt } from "lucide-react";

export const metadata: Metadata = { title: "Minha conta", robots: { index: false } };

export default async function AccountHome() {
  const user = await requireCustomer();
  const [orders, stats, s] = await Promise.all([userOrders(user.id, 20), customerStats(user.id), getSettings()]);
  const balance = s.loyalty.enabled ? await getBalance(user.id) : null;
  const last = orders[0];
  const favorites = orders.filter((o) => o.isFavorite).slice(0, 3);
  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["Pedidos", String(stats.orders)],
          ["Total em pedidos", formatMoney(stats.spentCents)],
          ...(balance !== null ? [["Pontos de fidelidade", String(balance)]] : []),
        ].map(([k, v]) => (
          <div key={k} className="rounded-3xl border border-ink-200/70 bg-paper p-5 shadow-soft">
            <p className="text-sm text-ink-500">{k}</p>
            <p className="mt-1 font-display text-3xl font-semibold text-ink-900">{v}</p>
          </div>
        ))}
      </div>
      <section>
        <h2 className="mb-4 text-2xl font-semibold text-ink-900">Último pedido</h2>
        {last ? <OrderCard o={last} tz={s.timezone} /> : <EmptyState icon={<Receipt className="size-7" />} title="Você ainda não fez pedidos" action={<LinkButton href="/cardapio">Ver cardápio</LinkButton>} />}
      </section>
      {favorites.length > 0 && (
        <section>
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-2xl font-semibold text-ink-900">Pedidos favoritos</h2>
            <Link href="/conta/pedidos" className="text-sm font-semibold text-rosso-600 hover:underline">
              Ver todos
            </Link>
          </div>
          <div className="space-y-4">
            {favorites.map((o) => (
              <OrderCard key={o.id} o={o} tz={s.timezone} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
