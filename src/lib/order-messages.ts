import type { OrderStatus } from "@/lib/db/schema";

/** Mensagem pronta de WhatsApp para avisar o cliente da etapa atual do pedido (texto em linguagem natural). */
export function statusWhatsappMessage(o: { number: number; customerName: string; status: OrderStatus; fulfillment: "delivery" | "pickup"; cancelReason?: string | null }, storeName: string, trackingUrl: string) {
  const name = o.customerName.trim().split(/\s+/)[0] ?? "";
  const hi = `Olá, ${name}! Aqui é da ${storeName}.`;
  const body: Record<OrderStatus, string> = {
    received: `Recebemos seu pedido #${o.number}. Já já ele é confirmado.`,
    confirmed: `Seu pedido #${o.number} foi confirmado! 🍕`,
    preparing: `Seu pedido #${o.number} já está em preparo.`,
    out_for_delivery: `Seu pedido #${o.number} saiu para entrega e já está a caminho! 🛵`,
    ready_for_pickup: `Seu pedido #${o.number} está pronto para retirada no balcão.`,
    delivered: `Seu pedido #${o.number} foi entregue. Bom apetite e obrigado pela preferência! Se puder, conte como foi: sua avaliação ajuda muito.`,
    canceled: `Seu pedido #${o.number} foi cancelado${o.cancelReason ? `: ${o.cancelReason}` : "."} Qualquer dúvida, é só responder esta mensagem.`,
  };
  return `${hi} ${body[o.status]}\nAcompanhe: ${trackingUrl}`;
}
