import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { requireStaff } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getSettings } from "@/lib/services/settings";
import { PAYMENT_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/services/orders";
import { uuid } from "@/lib/validation/schemas";
import { formatMoney, formatPhone, formatCep } from "@/lib/utils";
import { formatDateTime, formatSlotLabel } from "@/lib/time";
import { AutoPrint } from "./auto-print";

export const metadata = { title: "Comanda", robots: { index: false, follow: false } };

/**
 * Comanda para impressora térmica de 80 mm (também funciona em 58 mm e em papel A4).
 * ?via=cozinha → sem preços nem dados de pagamento. ?auto=1 → abre a impressão sozinha.
 */
export default async function Comanda({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ via?: string; auto?: string }> }) {
  await requireStaff("orders");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!uuid.safeParse(id).success) notFound();
  const order = await db.query.orders.findFirst({ where: eq(schema.orders.id, id) });
  if (!order) notFound();
  const [items, s] = await Promise.all([db.select().from(schema.orderItems).where(eq(schema.orderItems.orderId, id)).orderBy(asc(schema.orderItems.id)), getSettings()]);
  const kitchen = sp.via === "cozinha";
  const delivery = order.fulfillment === "delivery";

  return (
    <div className="min-h-dvh bg-cream-100 py-6 print:bg-white print:py-0">
      <style>{`
        @page { size: 80mm auto; margin: 3mm; }
        @media print { .no-print { display: none !important; } body { background: #fff !important; } }
        .ticket { font-family: ui-monospace, "SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace; color: #000; }
        .ticket hr { border: 0; border-top: 1px dashed #000; margin: 6px 0; }
      `}</style>
      <AutoPrint auto={sp.auto === "1"} />
      <article className="ticket mx-auto w-[76mm] bg-white p-3 text-[12px] leading-snug shadow-soft print:w-full print:p-0 print:shadow-none">
        <header className="text-center">
          <p className="text-[14px] font-bold uppercase">{s.store.name}</p>
          {!kitchen && s.contact.phone && <p>{formatPhone(s.contact.phone)}</p>}
          <p className="mt-1 text-[11px] uppercase">{kitchen ? "Via da cozinha" : "Comanda do pedido"}</p>
        </header>
        <hr />
        <p className="text-center text-[22px] font-black">PEDIDO #{order.number}</p>
        <p className="text-center text-[15px] font-bold uppercase">{delivery ? "Entrega" : "Retirada no balcão"}</p>
        <p className="text-center">{formatDateTime(order.createdAt, s.timezone)}</p>
        {order.scheduledFor && <p className="mt-1 border border-black p-1 text-center font-bold">AGENDADO: {formatSlotLabel(order.scheduledFor, s.timezone)}</p>}
        <hr />

        <p className="font-bold">{order.customerName}</p>
        <p>{formatPhone(order.customerPhone)}</p>
        {delivery && !kitchen && (
          <div className="mt-1">
            <p>
              {order.street}, {order.addressNumber}
              {order.complement ? ` — ${order.complement}` : ""}
            </p>
            <p>
              {order.neighborhoodName}
              {order.cep ? ` · ${formatCep(order.cep)}` : ""}
            </p>
            {order.reference && <p>Ref.: {order.reference}</p>}
          </div>
        )}
        <hr />

        <ul className="space-y-2">
          {items.map((it) => (
            <li key={it.id}>
              <div className="flex justify-between gap-2 font-bold">
                <span className="text-[13px]">
                  {it.quantity}x {it.name}
                  {it.details.sizeName ? ` (${it.details.sizeName})` : ""}
                </span>
                {!kitchen && <span className="shrink-0">{formatMoney(it.totalCents)}</span>}
              </div>
              {it.details.combo?.map((c) => (
                <p key={c.label} className="pl-3">
                  {c.label}: {c.flavors.join(" / ")}
                </p>
              ))}
              {it.details.flavors && it.details.flavors.length > 1 && <p className="pl-3">Meio a meio: {it.details.flavors.map((f) => `1/${it.details.flavors!.length} ${f.name}`).join(" + ")}</p>}
              {it.details.options?.map((o) => (
                <p key={o.id} className="pl-3">
                  + {o.group}: {o.name}
                </p>
              ))}
              {it.details.removedIngredients?.length ? <p className="pl-3 font-bold">*** SEM: {it.details.removedIngredients.join(", ").toUpperCase()} ***</p> : null}
              {it.notes && <p className="pl-3 font-bold">OBS: {it.notes}</p>}
            </li>
          ))}
        </ul>
        {order.notes && (
          <>
            <hr />
            <p className="font-bold">OBSERVAÇÕES DO PEDIDO:</p>
            <p>{order.notes}</p>
          </>
        )}

        {!kitchen && (
          <>
            <hr />
            <div className="space-y-0.5">
              <p className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatMoney(order.subtotalCents)}</span>
              </p>
              {delivery && (
                <p className="flex justify-between">
                  <span>Entrega</span>
                  <span>{formatMoney(order.deliveryFeeCents)}</span>
                </p>
              )}
              {order.discountCents > 0 && (
                <p className="flex justify-between">
                  <span>Desconto</span>
                  <span>- {formatMoney(order.discountCents)}</span>
                </p>
              )}
              <p className="flex justify-between text-[16px] font-black">
                <span>TOTAL</span>
                <span>{formatMoney(order.totalCents)}</span>
              </p>
            </div>
            <hr />
            <p className="font-bold">
              Pagamento: {PAYMENT_LABELS[order.paymentMethod]} ({PAYMENT_STATUS_LABELS[order.paymentStatus].toLowerCase()})
            </p>
            {order.changeForCents ? (
              <p className="font-bold">
                Troco para {formatMoney(order.changeForCents)} → levar {formatMoney(order.changeForCents - order.totalCents)}
              </p>
            ) : null}
          </>
        )}
        <hr />
        <p className="text-center text-[11px]">Obrigado pela preferência!</p>
      </article>
    </div>
  );
}
