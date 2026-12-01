import Link from "next/link";
import { asc, inArray, sql } from "drizzle-orm";
import { Bike, Clock, MessageCircle, Printer, Store } from "lucide-react";
import { statusWhatsappMessage } from "@/lib/order-messages";
import { SITE_URL } from "@/lib/env";
import { requireStaff } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getSettings } from "@/lib/services/settings";
import { STATUS_LABELS, statusFlow, PAYMENT_LABELS } from "@/lib/services/orders";
import { advanceDueOrders } from "@/lib/services/order-automation";
import { updateStatusAction } from "../../actions/orders";
import { ActionForm } from "@/components/admin/action-form";
import { AdminHeader } from "@/components/admin/ui";
import { AutoRefresh } from "@/components/admin/auto-refresh";
import { PushToggle } from "@/components/admin/push-toggle";
import { KitchenAutoPrint } from "@/components/admin/kitchen-autoprint";
import { formatMoney, whatsappLink } from "@/lib/utils";
import { formatSlotLabel, formatTime } from "@/lib/time";
import { cn } from "@/lib/utils";

export const metadata = { title: "Cozinha" };
export const dynamic = "force-dynamic";

const COLUMNS: { title: string; statuses: schema.OrderStatus[]; tone: string }[] = [
  { title: "Novos", statuses: ["received"], tone: "border-rosso-500 bg-rosso-50" },
  { title: "Em preparo", statuses: ["confirmed", "preparing"], tone: "border-amber-500 bg-[#fdf6e9]" },
  { title: "Prontos / a caminho", statuses: ["ready_for_pickup", "out_for_delivery"], tone: "border-basil-600 bg-basil-50" },
];

/** Minutos desde o pedido (renderizado no servidor a cada atualização da tela). */
function minutesSince(d: Date) {
  return Math.max(0, Math.round((Date.now() - d.getTime()) / 60000));
}

/** Quadro da cozinha: pedidos em andamento em colunas, com botão grande para avançar a etapa. Feito para tablet ou TV. */
export default async function KitchenBoard() {
  await requireStaff("orders");
  const s = await getSettings();
  await advanceDueOrders({ settings: s });
  const active = COLUMNS.flatMap((c) => c.statuses);
  const [orders, [latest]] = await Promise.all([
    db.select().from(schema.orders).where(inArray(schema.orders.status, active)).orderBy(asc(schema.orders.createdAt)).limit(120),
    db.select({ max: sql<number>`coalesce(max(${schema.orders.number}),0)::int` }).from(schema.orders),
  ]);
  const items = orders.length ? await db.select().from(schema.orderItems).where(inArray(schema.orderItems.orderId, orders.map((o) => o.id))) : [];
  const byOrder = new Map<string, typeof items>();
  for (const it of items) byOrder.set(it.orderId, [...(byOrder.get(it.orderId) ?? []), it]);

  return (
    <div>
      <AdminHeader title="Cozinha" description="Pedidos em andamento. A tela se atualiza sozinha; ligue o som para ouvir quando chegar pedido novo." actions={
          <div className="flex flex-col items-end gap-2">
            <AutoRefresh latest={Number(latest?.max ?? 0)} seconds={15} />
            <KitchenAutoPrint orders={orders.map((o) => ({ id: o.id, number: o.number }))} />
            <PushToggle />
          </div>
        } />
      <div className="grid gap-5 xl:grid-cols-3">
        {COLUMNS.map((col) => {
          const list = orders.filter((o) => col.statuses.includes(o.status));
          return (
            <section key={col.title} aria-label={col.title} className="min-w-0">
              <h2 className="mb-3 flex items-center justify-between font-display text-xl font-semibold text-ink-900">
                {col.title}
                <span className="rounded-full bg-ink-900 px-2.5 py-0.5 text-sm text-cream-50">{list.length}</span>
              </h2>
              <div className="space-y-3">
                {list.length === 0 && <p className="rounded-2xl border border-dashed border-ink-200 p-5 text-center text-sm text-ink-500">Nenhum pedido aqui.</p>}
                {list.map((o) => {
                  const flow = statusFlow(o.fulfillment);
                  const next = flow[flow.indexOf(o.status) + 1];
                  const mins = minutesSince(o.createdAt);
                  const late = !o.scheduledFor && mins >= 45;
                  return (
                    <article key={o.id} className={cn("rounded-3xl border-l-8 bg-paper p-4 shadow-soft", col.tone)}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link href={`/admin/pedidos/${o.id}`} className="font-display text-2xl font-bold text-ink-900 hover:text-rosso-600">
                            #{o.number}
                          </Link>
                          <p className="text-sm font-semibold text-ink-700">{o.customerName.split(" ")[0]}</p>
                        </div>
                        <div className="text-right text-sm">
                          <p className="flex items-center justify-end gap-1 font-semibold text-ink-800">
                            {o.fulfillment === "delivery" ? <Bike className="size-4" /> : <Store className="size-4" />}
                            {o.fulfillment === "delivery" ? o.neighborhoodName : "Retirada"}
                          </p>
                          <p className={cn("flex items-center justify-end gap-1", late ? "font-bold text-rosso-700" : "text-ink-500")}>
                            <Clock className="size-3.5" /> {formatTime(o.createdAt, s.timezone)} · há {mins} min
                          </p>
                        </div>
                      </div>
                      {o.scheduledFor && <p className="mt-2 rounded-xl bg-ink-900 px-3 py-1.5 text-sm font-bold text-cream-50">Agendado: {formatSlotLabel(o.scheduledFor, s.timezone)}</p>}
                      <ul className="mt-3 space-y-1.5 text-[0.95rem]">
                        {(byOrder.get(o.id) ?? []).map((it) => (
                          <li key={it.id}>
                            <span className="font-bold">{it.quantity}×</span> {it.name}
                            {it.details.sizeName ? <span className="font-semibold"> ({it.details.sizeName})</span> : null}
                            {it.details.options?.length ? <span className="block pl-5 text-sm text-ink-600">+ {it.details.options.map((op) => op.name).join(", ")}</span> : null}
                            {it.details.combo?.map((c) => (
                              <span key={c.label} className="block pl-5 text-sm text-ink-600">
                                {c.label}: {c.flavors.join(" / ")}
                              </span>
                            ))}
                            {it.details.removedIngredients?.length ? <span className="block pl-5 text-sm font-bold text-rosso-700">SEM: {it.details.removedIngredients.join(", ")}</span> : null}
                            {it.notes ? <span className="block pl-5 text-sm font-semibold text-ink-900">Obs.: {it.notes}</span> : null}
                          </li>
                        ))}
                      </ul>
                      {o.notes && <p className="mt-2 rounded-xl bg-cream-100 px-3 py-2 text-sm font-semibold">Obs. do pedido: {o.notes}</p>}
                      <p className="mt-2 text-xs text-ink-500">
                        {PAYMENT_LABELS[o.paymentMethod]} · {formatMoney(o.totalCents)}
                        {o.changeForCents ? ` · troco p/ ${formatMoney(o.changeForCents)}` : ""}
                      </p>
                      <div className="mt-3 flex items-center gap-2">
                        {next && (
                          <ActionForm action={updateStatusAction} submitLabel={`→ ${STATUS_LABELS[next]}`} submitSize="md" className="flex-1 space-y-0 [&_button]:w-full">
                            <input type="hidden" name="id" value={o.id} />
                            <input type="hidden" name="status" value={next} />
                          </ActionForm>
                        )}
                        <a
                          href={whatsappLink(o.customerPhone, statusWhatsappMessage(o, s.store.name, `${SITE_URL}/pedido/${o.publicToken}`))}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="grid size-11 shrink-0 place-items-center rounded-full border border-ink-200 bg-paper text-[#1f8f4e] hover:bg-[#e9f7ef]"
                          aria-label={`Avisar no WhatsApp o cliente do pedido ${o.number}: ${STATUS_LABELS[o.status]}`}
                          title="Avisar o cliente no WhatsApp (mensagem pronta da etapa atual)"
                        >
                          <MessageCircle className="size-5" />
                        </a>
                        <a href={`/admin/comanda/${o.id}?via=cozinha&auto=1`} target="_blank" rel="noopener" className="grid size-11 shrink-0 place-items-center rounded-full border border-ink-200 bg-paper text-ink-700 hover:text-rosso-600" aria-label={`Imprimir comanda do pedido ${o.number}`}>
                          <Printer className="size-5" />
                        </a>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
