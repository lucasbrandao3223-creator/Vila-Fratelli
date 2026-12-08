import type { Metadata } from "next";
import { deliveryFeeToConfirm } from "@/lib/delivery-fee";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { CheckCircle2, MapPin, Store, CalendarClock, Wallet, MessageCircle, Repeat } from "lucide-react";
import { getOrderByToken, PAYMENT_LABELS, PAYMENT_STATUS_LABELS, STATUS_LABELS, statusFlow } from "@/lib/services/orders";
import { getSettings } from "@/lib/services/settings";
import { buildPixPayload } from "@/lib/payments/pix";
import { buildOrderWhatsappMessage } from "@/lib/whatsapp-message";
import { OrderTracker } from "@/components/site/order-tracker";
import { CopyButton } from "@/components/site/copy-button";
import { ReviewForm } from "@/components/site/review-form";
import { GoogleReviewPrompt } from "@/components/site/google-review-prompt";
import { googleReviewTarget, siteWhatsapp } from "@/lib/settings-schema";
import { ReorderButton } from "@/components/site/reorder-button";
import { LinkButton, buttonClass } from "@/components/ui/button";
import { Alert, Badge, Stars } from "@/components/ui/misc";
import { formatMoney, maskPhone, whatsappLink } from "@/lib/utils";
import { formatDateTime, formatSlotLabel, formatTime } from "@/lib/time";
import { SITE_URL } from "@/lib/env";
import { mercadoPagoConfigured } from "@/lib/payments/mercadopago";

export const metadata: Metadata = { title: "Acompanhar pedido", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function OrderPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ novo?: string; pagamento?: string }> }) {
  const [{ token }, sp] = await Promise.all([params, searchParams]);
  const [data, s] = await Promise.all([getOrderByToken(token), getSettings()]);
  if (!data) notFound();
  const { order, items, history, review } = data;
  const google = googleReviewTarget(s);
  const flow = statusFlow(order.fulfillment);
  const times: Record<string, string> = {};
  for (const h of history) times[h.status] = formatTime(h.createdAt, s.timezone);

  const pixPayload =
    order.paymentMethod === "pix" && order.paymentStatus === "pending" && s.payments.pixKey && order.status !== "canceled"
      ? buildPixPayload({ keyType: s.payments.pixKeyType, key: s.payments.pixKey, merchantName: s.payments.pixMerchantName || s.store.shortName, merchantCity: s.payments.pixMerchantCity || s.address.city || "BRASIL", amountCents: order.totalCents, txid: `VF${order.number}` })
      : null;
  const pixQr = pixPayload ? await QRCode.toString(pixPayload, { type: "svg", margin: 1, color: { dark: "#2b1d16", light: "#fffdf8" } }) : null;
  const trackingUrl = `${SITE_URL}/pedido/${order.publicToken}`;
  const waText = buildOrderWhatsappMessage(order, items.map((i) => ({ ...i, details: i.details })), { trackingUrl, tz: s.timezone });

  return (
    <div className="container-page max-w-5xl pt-8 pb-16 md:pt-12">
      {sp.novo && (
        <div className="mb-8 flex animate-fade-up flex-col items-center rounded-[2rem] bg-paper p-8 text-center shadow-soft sm:p-10">
          <span className="grid size-16 place-items-center rounded-full bg-basil-50 text-basil-600">
            <CheckCircle2 className="size-9" />
          </span>
          <h1 className="mt-5 text-3xl font-semibold text-ink-900 sm:text-4xl">Pedido #{order.number} recebido!</h1>
          <p className="mt-2 max-w-md text-ink-600">Obrigado, {order.customerName.split(" ")[0]}! Você pode acompanhar cada etapa por esta página — ela se atualiza sozinha.</p>
          {siteWhatsapp(s) && (
            <a href={whatsappLink(siteWhatsapp(s), waText)} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "lg", "mt-6 !bg-[#1f9d55] !shadow-none hover:!bg-[#188046]")}>
              <MessageCircle className="size-5" /> Enviar pedido pelo WhatsApp
            </a>
          )}
          <p className="mt-3 text-xs text-ink-500">Guarde este link para acompanhar: o número do pedido e seu telefone também permitem consultar em “Acompanhar pedido”.</p>
        </div>
      )}
      {sp.pagamento === "falhou" && <Alert tone="error" className="mb-6" title="O pagamento online não foi concluído.">Você pode tentar novamente abaixo ou falar com a pizzaria.</Alert>}
      {sp.pagamento === "indisponivel" && <Alert tone="error" className="mb-6">O pagamento online está indisponível agora. Fale com a pizzaria.</Alert>}

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <section className="rounded-3xl border border-ink-200/70 bg-paper p-6 shadow-soft sm:p-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                {!sp.novo && <h1 className="text-3xl font-semibold text-ink-900">Pedido #{order.number}</h1>}
                <p className="text-sm text-ink-500">Feito em {formatDateTime(order.createdAt, s.timezone)}</p>
              </div>
              <Badge tone={order.status === "canceled" ? "red" : order.status === "delivered" ? "green" : "amber"}>{STATUS_LABELS[order.status]}</Badge>
            </div>
            <OrderTracker token={order.publicToken} status={order.status} flow={flow} labels={STATUS_LABELS} times={times} />
            {order.status === "canceled" && order.cancelReason && <p className="mt-3 text-sm text-ink-600">Motivo: {order.cancelReason}</p>}
          </section>

          {pixPayload && pixQr && (
            <section className="rounded-3xl border border-ink-200/70 bg-paper p-6 shadow-soft sm:p-8">
              <h2 className="font-display text-xl font-semibold text-ink-900">Pague com Pix</h2>
              <p className="mt-1 text-sm text-ink-600">
                Valor: <strong>{formatMoney(order.totalCents)}</strong>. Escaneie o QR Code ou use o código copia e cola. A pizzaria confere o recebimento e atualiza o status do pagamento.
              </p>
              <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row sm:items-start">
                <div className="w-48 shrink-0 rounded-2xl border border-ink-200 bg-paper p-2" role="img" aria-label="QR Code Pix" dangerouslySetInnerHTML={{ __html: pixQr }} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-ink-500 uppercase">Pix copia e cola</p>
                  <p className="mt-1 rounded-xl bg-cream-100 p-3 font-mono text-xs break-all text-ink-700">{pixPayload}</p>
                  <div className="mt-3">
                    <CopyButton text={pixPayload} label="Copiar código Pix" />
                  </div>
                </div>
              </div>
            </section>
          )}

          {order.paymentMethod === "online" && order.paymentStatus !== "paid" && order.status !== "canceled" && mercadoPagoConfigured() && (
            <section className="rounded-3xl border border-ink-200/70 bg-paper p-6 shadow-soft">
              <h2 className="font-display text-xl font-semibold text-ink-900">Pagamento online pendente</h2>
              <p className="mt-1 text-sm text-ink-600">Conclua o pagamento no ambiente seguro do Mercado Pago.</p>
              <a href={`/api/payments/mercadopago/checkout?pedido=${order.publicToken}`} className={buttonClass("primary", "md", "mt-4")}>
                Pagar {formatMoney(order.totalCents)}
              </a>
            </section>
          )}

          {order.status === "delivered" && (
            <section className="rounded-3xl border border-ink-200/70 bg-paper p-6 shadow-soft sm:p-8">
              <h2 className="font-display text-xl font-semibold text-ink-900">{review ? "Sua avaliação" : "Como foi seu pedido?"}</h2>
              <div className="mt-4">
                {review ? (
                  <div>
                    <Stars value={review.rating} size={20} />
                    {review.comment && <p className="mt-2 text-ink-700">{review.comment}</p>}
                    <p className="mt-2 text-xs text-ink-500">{review.status === "approved" ? "Publicada" : review.status === "pending" ? "Aguardando revisão" : "Não publicada"}</p>
                    {google && <GoogleReviewPrompt url={google.url} comment={review.comment} direct={google.direct} />}
                  </div>
                ) : (
                  <ReviewForm token={order.publicToken} googleReviewUrl={google?.url} googleDirect={google?.direct} />
                )}
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <section className="rounded-3xl border border-ink-200/70 bg-paper p-6 shadow-soft">
            <h2 className="font-display text-lg font-semibold text-ink-900">Itens</h2>
            <ul className="mt-4 space-y-3 text-sm">
              {items.map((it) => (
                <li key={it.id}>
                  <div className="flex justify-between gap-3">
                    <span className="font-semibold text-ink-800">
                      {it.quantity}× {it.name}
                    </span>
                    <span className="tabular-nums">{formatMoney(it.totalCents)}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-500">
                    {[it.details.sizeName, ...(it.details.combo ?? []).map((c) => `${c.label}: ${c.flavors.join(" / ")}`), ...(it.details.options ?? []).map((o) => o.name), it.details.removedIngredients?.length ? `Sem ${it.details.removedIngredients.join(", ").toLowerCase()}` : null, it.notes ? `Obs.: ${it.notes}` : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </li>
              ))}
            </ul>
            <dl className="mt-5 space-y-1.5 border-t border-ink-200/70 pt-4 text-sm">
              <div className="flex justify-between text-ink-600">
                <dt>Subtotal</dt>
                <dd className="tabular-nums">{formatMoney(order.subtotalCents)}</dd>
              </div>
              {(order.deliveryFeeCents > 0 || deliveryFeeToConfirm(order)) && (
                <div className="flex justify-between text-ink-600">
                  <dt>Entrega</dt>
                  <dd className="tabular-nums">{order.deliveryFeeCents > 0 ? formatMoney(order.deliveryFeeCents) : "A combinar"}</dd>
                </div>
              )}
              {order.discountCents > 0 && (
                <div className="flex justify-between text-basil-700">
                  <dt>Descontos{order.couponCode ? ` (${order.couponCode})` : ""}</dt>
                  <dd className="tabular-nums">- {formatMoney(order.discountCents)}</dd>
                </div>
              )}
              <div className="flex justify-between pt-2 text-base font-bold text-ink-900">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatMoney(order.totalCents)}</dd>
              </div>
            </dl>
          </section>

          <section className="space-y-4 rounded-3xl border border-ink-200/70 bg-paper p-6 text-sm shadow-soft">
            <div className="flex gap-3">
              {order.fulfillment === "delivery" ? <MapPin className="size-5 shrink-0 text-rosso-500" /> : <Store className="size-5 shrink-0 text-rosso-500" />}
              <div>
                <p className="font-semibold text-ink-900">{order.fulfillment === "delivery" ? "Entrega" : "Retirada no local"}</p>
                {order.fulfillment === "delivery" ? (
                  <p className="text-ink-600">
                    {order.street}, {order.addressNumber}
                    {order.complement ? ` — ${order.complement}` : ""}
                    <br />
                    {order.neighborhoodName}
                  </p>
                ) : (
                  <p className="text-ink-600">{[s.address.street, s.address.number].filter(Boolean).join(", ") || "Endereço da loja"}</p>
                )}
              </div>
            </div>
            {order.scheduledFor && (
              <div className="flex gap-3">
                <CalendarClock className="size-5 shrink-0 text-rosso-500" />
                <div>
                  <p className="font-semibold text-ink-900">Agendado</p>
                  <p className="text-ink-600">{formatSlotLabel(order.scheduledFor, s.timezone)}</p>
                </div>
              </div>
            )}
            <div className="flex gap-3">
              <Wallet className="size-5 shrink-0 text-rosso-500" />
              <div>
                <p className="font-semibold text-ink-900">{PAYMENT_LABELS[order.paymentMethod]}</p>
                <p className="text-ink-600">
                  {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                  {order.changeForCents ? ` · troco para ${formatMoney(order.changeForCents)}` : ""}
                </p>
              </div>
            </div>
            <p className="text-xs text-ink-500">
              {order.customerName} · {maskPhone(order.customerPhone)}
            </p>
          </section>

          <div className="flex flex-col gap-2">
            <ReorderButton items={items.map((i) => ({ config: i.config }))} />
            {!sp.novo && siteWhatsapp(s) && (
              <a href={whatsappLink(siteWhatsapp(s), `Olá! Tenho uma dúvida sobre o pedido #${order.number}.`)} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "md")}>
                <MessageCircle className="size-4" /> Falar com a pizzaria
              </a>
            )}
            <LinkButton href="/cardapio" variant="ghost" icon={<Repeat className="size-4" />}>
              Voltar ao cardápio
            </LinkButton>
          </div>
        </aside>
      </div>
    </div>
  );
}
