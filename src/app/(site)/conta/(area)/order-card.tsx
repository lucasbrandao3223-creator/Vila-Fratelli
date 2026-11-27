import Link from "next/link";
import { Star } from "lucide-react";
import { Badge } from "@/components/ui/misc";
import { ReorderButton } from "@/components/site/reorder-button";
import { STATUS_LABELS } from "@/lib/services/orders";
import { formatMoney } from "@/lib/utils";
import { formatDateTime } from "@/lib/time";
import { toggleFavoriteOrderAction } from "../actions";
import type { userOrders } from "@/lib/services/customers";

type O = Awaited<ReturnType<typeof userOrders>>[number];

export function OrderCard({ o, tz }: { o: O; tz: string }) {
  return (
    <article className="rounded-3xl border border-ink-200/70 bg-paper p-5 shadow-soft sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-xl font-semibold text-ink-900">Pedido #{o.number}</h3>
          <p className="text-sm text-ink-500">{formatDateTime(o.createdAt, tz)}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={o.status === "canceled" ? "red" : o.status === "delivered" ? "green" : "amber"}>{STATUS_LABELS[o.status]}</Badge>
          <form action={toggleFavoriteOrderAction}>
            <input type="hidden" name="id" value={o.id} />
            <button className="grid size-9 place-items-center rounded-full hover:bg-cream-200" aria-label={o.isFavorite ? "Remover dos pedidos favoritos" : "Marcar como pedido favorito"} aria-pressed={o.isFavorite}>
              <Star className={o.isFavorite ? "size-5 fill-amber-500 text-amber-500" : "size-5 text-ink-400"} />
            </button>
          </form>
        </div>
      </div>
      <p className="mt-3 text-sm text-ink-700">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="font-bold text-ink-900 tabular-nums">{formatMoney(o.totalCents)}</p>
        <div className="flex flex-wrap gap-2">
          <Link href={`/pedido/${o.publicToken}`} className="inline-flex h-11 items-center rounded-full px-4 text-sm font-semibold text-ink-700 hover:bg-cream-200">
            Detalhes
          </Link>
          <ReorderButton items={o.items.map((i) => ({ config: i.config }))} variant="secondary" label="Repetir" />
        </div>
      </div>
    </article>
  );
}
