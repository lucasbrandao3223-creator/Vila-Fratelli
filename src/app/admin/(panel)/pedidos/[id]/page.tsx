import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { ChevronLeft, MessageCircle, Phone, MapPin, Store, Printer } from "lucide-react";
import { requireStaff } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getSettings } from "@/lib/services/settings";
import { PAYMENT_LABELS, PAYMENT_STATUS_LABELS, STATUS_LABELS, statusFlow } from "@/lib/services/orders";
import { deleteOrderAction, editOrderAction, updatePaymentAction, updateStatusAction } from "../../../actions/orders";
import { can } from "@/lib/auth/permissions";
import { ActionForm } from "@/components/admin/action-form";
import { AdminHeader, Panel, OrderStatusBadge, PaymentBadge } from "@/components/admin/ui";
import { PrintButton } from "@/components/admin/print-button";
import { Field, Input } from "@/components/ui/field";
import { buttonClass } from "@/components/ui/button";
import { formatMoney, formatPhone, whatsappLink, formatCep } from "@/lib/utils";
import { formatDateTime, formatSlotLabel } from "@/lib/time";
import { uuid } from "@/lib/validation/schemas";
import { statusWhatsappMessage } from "@/lib/order-messages";
import { SITE_URL } from "@/lib/env";
import { advanceDueOrders, nextAutomaticStep } from "@/lib/services/order-automation";

export const metadata = { title: "Pedido" };

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff("orders");
  const canDelete = can(user.role, "team");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  await advanceDueOrders({ orderId: id });
  const order = await db.query.orders.findFirst({ where: eq(schema.orders.id, id) });
  if (!order) notFound();
  const [items, history, s] = await Promise.all([
    db.select().from(schema.orderItems).where(eq(schema.orderItems.orderId, id)),
    db
      .select({ h: schema.orderStatusHistory, by: schema.users.name })
      .from(schema.orderStatusHistory)
      .leftJoin(schema.users, eq(schema.users.id, schema.orderStatusHistory.byUserId))
      .where(eq(schema.orderStatusHistory.orderId, id))
      .orderBy(asc(schema.orderStatusHistory.createdAt)),
    getSettings(),
  ]);
  const flow = statusFlow(order.fulfillment);
  const idx = flow.indexOf(order.status);
  const next = order.status !== "canceled" && idx >= 0 && idx < flow.length - 1 ? flow[idx + 1]! : null;
  const final = order.status === "delivered" || order.status === "canceled";
  const since = [...history].reverse().find(({ h }) => h.status === order.status)?.h.createdAt ?? order.createdAt;
  const auto = s.automation.enabled && !final ? nextAutomaticStep(s.automation, { ...order, since }) : null;

  return (
    <div className="print:text-black">
      <Link href="/admin/pedidos" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-ink-600 hover:text-rosso-600 print:hidden">
        <ChevronLeft className="size-4" /> Pedidos
      </Link>
      <AdminHeader
        title={`Pedido #${order.number}`}
        description={`Recebido em ${formatDateTime(order.createdAt, s.timezone)}`}
        actions={
          <div className="flex items-center gap-2 print:hidden">
            <OrderStatusBadge status={order.status} label={STATUS_LABELS[order.status]} />
            <a href={`/admin/comanda/${order.id}?auto=1`} target="_blank" rel="noopener" className={buttonClass("secondary", "sm")}>
              <Printer className="size-4" /> Comanda
            </a>
            <a href={`/admin/comanda/${order.id}?via=cozinha&auto=1`} target="_blank" rel="noopener" className={buttonClass("ghost", "sm")}>
              Via da cozinha
            </a>
            <PrintButton />
          </div>
        }
      />
      {order.scheduledFor && <p className="mb-4 rounded-2xl bg-rosso-50 px-4 py-3 font-semibold text-rosso-700">Pedido agendado para {formatSlotLabel(order.scheduledFor, s.timezone)}</p>}

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Panel title="Itens">
            <ul className="divide-y divide-ink-200/70">
              {items.map((it) => (
                <li key={it.id} className="py-3">
                  <div className="flex justify-between gap-3">
                    <p className="text-base font-semibold text-ink-900">
                      {it.quantity}× {it.name}
                      {it.details.sizeName ? ` (${it.details.sizeName})` : ""}
                    </p>
                    <p className="font-semibold tabular-nums">{formatMoney(it.totalCents)}</p>
                  </div>
                  <ul className="mt-1 space-y-0.5 text-sm text-ink-700">
                    {it.details.combo?.map((c) => (
                      <li key={c.label}>
                        {c.label}: <strong>{c.flavors.join(" / ")}</strong>
                      </li>
                    ))}
                    {it.details.options?.map((o) => (
                      <li key={o.id}>
                        + {o.group}: {o.name} ({formatMoney(o.priceCents)})
                      </li>
                    ))}
                    {it.details.removedIngredients?.length ? <li className="font-semibold text-rosso-700">SEM: {it.details.removedIngredients.join(", ")}</li> : null}
                    {it.notes && <li className="font-semibold text-ink-900">Obs.: {it.notes}</li>}
                  </ul>
                  <p className="mt-1 text-xs text-ink-400">{formatMoney(it.unitPriceCents)} cada</p>
                </li>
              ))}
            </ul>
            {order.notes && <p className="mt-3 rounded-2xl bg-cream-100 p-3 text-sm"><strong>Observações do pedido:</strong> {order.notes}</p>}
            <dl className="mt-4 space-y-1 border-t border-ink-200/70 pt-4 text-sm">
              <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular-nums">{formatMoney(order.subtotalCents)}</dd></div>
              <div className="flex justify-between"><dt>Taxa de entrega</dt><dd className="tabular-nums">{formatMoney(order.deliveryFeeCents)}</dd></div>
              {order.discountCents > 0 && (
                <div className="flex justify-between text-basil-700">
                  <dt>Descontos {[order.couponCode && `cupom ${order.couponCode}`, order.loyaltyRewardName && `recompensa: ${order.loyaltyRewardName}`].filter(Boolean).join(" · ")}</dt>
                  <dd className="tabular-nums">- {formatMoney(order.discountCents)}</dd>
                </div>
              )}
              <div className="flex justify-between pt-2 text-lg font-bold"><dt>Total</dt><dd className="tabular-nums">{formatMoney(order.totalCents)}</dd></div>
            </dl>
          </Panel>

          {!final && (
            <details className="rounded-3xl border border-ink-200/70 bg-paper p-5 shadow-soft print:hidden">
              <summary className="cursor-pointer font-display text-lg font-semibold text-ink-900">Editar itens e valores</summary>
              <ActionForm action={editOrderAction} submitLabel="Salvar alterações" submitVariant="secondary" className="mt-4">
                <input type="hidden" name="id" value={order.id} />
                <ul className="space-y-2">
                  {items.map((it) => (
                    <li key={it.id} className="flex items-center justify-between gap-3 text-sm">
                      <label htmlFor={`qty_${it.id}`} className="min-w-0 flex-1">
                        {it.name}
                        {it.details.sizeName ? ` (${it.details.sizeName})` : ""} <span className="text-ink-500">· {formatMoney(it.unitPriceCents)} cada</span>
                      </label>
                      <Input id={`qty_${it.id}`} name={`qty_${it.id}`} type="number" min={0} max={99} defaultValue={it.quantity} className="w-20 text-center" aria-label={`Quantidade de ${it.name}`} />
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-ink-500">Quantidade 0 remove o item. Para trocar um item por outro, remova e combine o novo com o cliente (ou faça um novo pedido).</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {order.fulfillment === "delivery" && (
                    <Field label="Taxa de entrega (R$)" htmlFor="deliveryFee">
                      <Input id="deliveryFee" name="deliveryFee" inputMode="decimal" defaultValue={(order.deliveryFeeCents / 100).toFixed(2).replace(".", ",")} />
                    </Field>
                  )}
                  <Field label="Desconto extra (R$)" htmlFor="extraDiscount" hint="Somado ao desconto que já existe.">
                    <Input id="extraDiscount" name="extraDiscount" inputMode="decimal" placeholder="0,00" />
                  </Field>
                </div>
                <Field label="Motivo da alteração" htmlFor="reason" required hint="Ex.: cliente pediu para tirar o refrigerante. Fica registrado.">
                  <Input id="reason" name="reason" maxLength={200} />
                </Field>
                {order.paymentStatus === "paid" && <p className="text-sm font-semibold text-rosso-700">Atenção: este pedido já está pago. Se o valor diminuir, combine a devolução da diferença com o cliente.</p>}
              </ActionForm>
            </details>
          )}

          {canDelete && (
            <details className="rounded-3xl border border-rosso-500/30 bg-paper p-5 shadow-soft print:hidden">
              <summary className="cursor-pointer text-sm font-semibold text-rosso-700">Excluir este pedido</summary>
              <p className="mt-3 text-sm text-ink-700">
                Use só para pedidos que não aconteceram de verdade (por exemplo, feitos para conferir o site). O pedido some das listas, da cozinha e do faturamento. Pontos de fidelidade e cupom são
                devolvidos. Para um pedido real que não vai sair, prefira “Cancelar pedido”.
              </p>
              <ActionForm action={deleteOrderAction} submitLabel="Excluir pedido de vez" submitVariant="secondary" className="mt-3">
                <input type="hidden" name="id" value={order.id} />
                <Field label="Para confirmar, digite EXCLUIR" htmlFor="confirm-delete">
                  <Input id="confirm-delete" name="confirm" autoComplete="off" maxLength={10} className="max-w-48" />
                </Field>
              </ActionForm>
            </details>
          )}

          <Panel title="Histórico" className="print:hidden">
            <ol className="space-y-2 text-sm">
              {history.map(({ h, by }) => (
                <li key={h.id} className="flex flex-wrap gap-x-3">
                  <span className="w-32 text-ink-500">{formatDateTime(h.createdAt, s.timezone)}</span>
                  <span className="font-semibold text-ink-800">{STATUS_LABELS[h.status]}</span>
                  {by && <span className="text-ink-500">por {by}</span>}
                  {h.note && <span className="text-ink-600">— {h.note}</span>}
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <div className="space-y-6">
          {!final && (
            <Panel title="Atualizar status" className="print:hidden">
              {s.automation.enabled && (
                <p className="mb-4 rounded-2xl bg-basil-50 px-3 py-2 text-sm text-basil-700">
                  {auto
                    ? <>
                        Automático: vai para <strong>{STATUS_LABELS[auto.status]}</strong> às <strong>{formatDateTime(auto.due, s.timezone).split(", ").pop()}</strong>
                        {order.scheduledFor && order.status === "confirmed"
                          ? <>, porque o cliente agendou para <strong>{formatDateTime(order.scheduledFor, s.timezone).split(", ").pop()}</strong> (começa a preparar {s.automation.readyAfter + (order.fulfillment === "delivery" ? s.automation.deliveryMinutes : 0)} min antes para ficar pronto no horário)</>
                          : null}
                        . Você também pode avançar agora.
                      </>
                    : order.status === "received" && (order.paymentMethod === "online" || order.paymentMethod === "pix") && order.paymentStatus !== "paid"
                      ? "Automático: confirma assim que o pagamento for marcado como pago."
                      : "A próxima etapa deste pedido é manual."}
                </p>
              )}
              {next && (
                <ActionForm action={updateStatusAction} submitLabel={`Avançar para: ${STATUS_LABELS[next]}`} className="mb-4">
                  <input type="hidden" name="id" value={order.id} />
                  <input type="hidden" name="status" value={next} />
                </ActionForm>
              )}
              <details className="rounded-2xl border border-ink-200 p-3 text-sm">
                <summary className="cursor-pointer font-semibold text-ink-700">Outras ações</summary>
                <div className="mt-3 space-y-4">
                  <ActionForm action={updateStatusAction} submitLabel="Definir status" submitVariant="secondary" submitSize="sm">
                    <input type="hidden" name="id" value={order.id} />
                    <select name="status" defaultValue={order.status} className="field-input" aria-label="Status">
                      {flow.map((st) => (
                        <option key={st} value={st}>
                          {STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </ActionForm>
                  <ActionForm action={updateStatusAction} submitLabel="Cancelar pedido" submitVariant="ghost" submitSize="sm">
                    <input type="hidden" name="id" value={order.id} />
                    <input type="hidden" name="status" value="canceled" />
                    <Input name="note" placeholder="Motivo do cancelamento (o cliente verá)" maxLength={300} aria-label="Motivo do cancelamento" />
                  </ActionForm>
                </div>
              </details>
            </Panel>
          )}

          {final && (
            <Panel title="Status" className="print:hidden">
              <p className="text-sm text-ink-700">
                Pedido <strong>{STATUS_LABELS[order.status].toLowerCase()}</strong>: ele já foi finalizado e o status não muda mais. O pagamento ainda pode ser ajustado abaixo.
              </p>
            </Panel>
          )}

          <Panel title="Cliente">
            <p className="text-lg font-semibold text-ink-900">{order.customerName}</p>
            <p className="text-sm text-ink-600">{formatPhone(order.customerPhone)}</p>
            {order.customerEmail && <p className="text-sm text-ink-600">{order.customerEmail}</p>}
            <div className="mt-3 flex flex-wrap gap-2 print:hidden">
              <a href={whatsappLink(order.customerPhone, statusWhatsappMessage(order, s.store.name, `${SITE_URL}/pedido/${order.publicToken}`))} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "sm")}>
                <MessageCircle className="size-4" /> Avisar no WhatsApp: {STATUS_LABELS[order.status].toLowerCase()}
              </a>
              <a href={whatsappLink(order.customerPhone, `Olá, ${order.customerName.split(" ")[0]}! Aqui é da ${s.store.name}, sobre o seu pedido #${order.number}.`)} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "sm")}>
                <MessageCircle className="size-4" /> Conversar
              </a>
              <a href={`tel:+55${order.customerPhone}`} className={buttonClass("ghost", "sm")}>
                <Phone className="size-4" /> Ligar
              </a>
              {order.userId && (
                <Link href={`/admin/clientes/${order.userId}`} className={buttonClass("ghost", "sm")}>
                  Ver cadastro
                </Link>
              )}
            </div>
          </Panel>

          <Panel title={order.fulfillment === "delivery" ? "Entrega" : "Retirada"}>
            {order.fulfillment === "delivery" ? (
              <div className="flex gap-2 text-sm">
                <MapPin className="size-5 shrink-0 text-rosso-500" />
                <div>
                  <p className="font-semibold text-ink-900">
                    {order.street}, {order.addressNumber}
                    {order.complement ? ` — ${order.complement}` : ""}
                  </p>
                  <p>{order.neighborhoodName}{order.cep ? ` · CEP ${formatCep(order.cep)}` : ""}</p>
                  {order.reference && <p className="text-ink-600">Ref.: {order.reference}</p>}
                  <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${order.street}, ${order.addressNumber} - ${order.neighborhoodName}${order.city ? ` - ${order.city}` : ""}`)}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-semibold text-rosso-600 hover:underline print:hidden">
                    Abrir no mapa
                  </a>
                </div>
              </div>
            ) : (
              <p className="flex items-center gap-2 text-sm"><Store className="size-5 text-rosso-500" /> Cliente vai retirar no balcão.</p>
            )}
          </Panel>

          <Panel title="Pagamento">
            <div className="flex items-center justify-between">
              <p className="font-semibold">{PAYMENT_LABELS[order.paymentMethod]}</p>
              <PaymentBadge status={order.paymentStatus} label={PAYMENT_STATUS_LABELS[order.paymentStatus]} />
            </div>
            {order.changeForCents ? <p className="mt-2 text-sm font-semibold text-rosso-700">Levar troco para {formatMoney(order.changeForCents)} (troco: {formatMoney(order.changeForCents - order.totalCents)})</p> : null}
            {order.paymentReference && <p className="mt-1 text-xs text-ink-500">Ref. provedor: {order.paymentReference}</p>}
            <ActionForm action={updatePaymentAction} submitLabel="Atualizar pagamento" submitVariant="secondary" submitSize="sm" className="mt-4 print:hidden">
              <input type="hidden" name="id" value={order.id} />
              <select name="paymentStatus" defaultValue={order.paymentStatus} className="field-input" aria-label="Status do pagamento">
                {Object.entries(PAYMENT_STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </ActionForm>
          </Panel>
        </div>
      </div>
    </div>
  );
}
