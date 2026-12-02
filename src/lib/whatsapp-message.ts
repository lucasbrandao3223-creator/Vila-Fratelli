import { formatMoney, formatPhone } from "./utils";
import { deliveryFeeToConfirm } from "./delivery-fee";
import { formatSlotLabel } from "./time";

type Item = { name: string; quantity: number; totalCents: number; notes?: string | null; details: { sizeName?: string; options?: { name: string }[]; removedIngredients?: string[]; combo?: { label: string; flavors: string[] }[] } };
type Order = {
  number: number;
  customerName: string;
  customerPhone: string;
  fulfillment: "delivery" | "pickup";
  street: string | null;
  addressNumber: string | null;
  complement: string | null;
  neighborhoodName: string | null;
  reference: string | null;
  scheduledFor: Date | string | null;
  paymentMethod: string;
  changeForCents: number | null;
  subtotalCents: number;
  deliveryFeeCents: number;
  discountCents: number;
  totalCents: number;
  notes: string | null;
};
const PAY: Record<string, string> = { pix: "Pix", cash: "Dinheiro", card_on_delivery: "Cartão na entrega", online: "Pagamento online" };

/** Resumo do pedido em texto para o WhatsApp (link wa.me). */
export function buildOrderWhatsappMessage(order: Order, items: Item[], opts: { trackingUrl?: string; tz?: string } = {}) {
  const L: string[] = [];
  L.push(`*Pedido #${order.number}* — Vila Fratelli`);
  L.push("");
  for (const it of items) {
    L.push(`• ${it.quantity}x ${it.name}${it.details.sizeName ? ` (${it.details.sizeName})` : ""} — ${formatMoney(it.totalCents)}`);
    if (it.details.combo?.length) for (const c of it.details.combo) L.push(`   ${c.label}: ${c.flavors.join(" / ")}`);
    if (it.details.options?.length) L.push(`   + ${it.details.options.map((o) => o.name).join(", ")}`);
    if (it.details.removedIngredients?.length) L.push(`   Sem: ${it.details.removedIngredients.join(", ")}`);
    if (it.notes) L.push(`   Obs.: ${it.notes}`);
  }
  L.push("");
  L.push(`Subtotal: ${formatMoney(order.subtotalCents)}`);
  if (order.deliveryFeeCents) L.push(`Entrega: ${formatMoney(order.deliveryFeeCents)}`);
  else if (order.fulfillment === "delivery" && deliveryFeeToConfirm(order)) L.push("Entrega: a combinar");
  if (order.discountCents) L.push(`Descontos: -${formatMoney(order.discountCents)}`);
  L.push(`*Total: ${formatMoney(order.totalCents)}*`);
  L.push("");
  L.push(`Pagamento: ${PAY[order.paymentMethod] ?? order.paymentMethod}${order.changeForCents ? ` (troco para ${formatMoney(order.changeForCents)})` : ""}`);
  if (order.fulfillment === "delivery") {
    L.push(`Entrega em: ${order.street}, ${order.addressNumber}${order.complement ? ` — ${order.complement}` : ""} — ${order.neighborhoodName}`);
    if (order.reference) L.push(`Referência: ${order.reference}`);
  } else L.push("Retirada no balcão");
  if (order.scheduledFor) L.push(`Agendado para: ${formatSlotLabel(new Date(order.scheduledFor), opts.tz)}`);
  if (order.notes) L.push(`Observações: ${order.notes}`);
  L.push("");
  L.push(`Cliente: ${order.customerName} — ${formatPhone(order.customerPhone)}`);
  if (opts.trackingUrl) L.push(`Acompanhar: ${opts.trackingUrl}`);
  return L.join("\n");
}
