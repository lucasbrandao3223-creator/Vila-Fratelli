import type { OrderStatus, PaymentMethod, PaymentStatus } from "@/lib/db/schema";
import type { Settings } from "@/lib/settings-schema";

/** Regras puras da automação de status (sem banco), usadas no servidor e nos testes. */
const MIN = 60_000;

export type AutomationOrder = {
  status: OrderStatus;
  fulfillment: "delivery" | "pickup";
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  scheduledFor: Date | null;
  /** quando o pedido entrou no status atual */
  since: Date;
};

/** Próxima etapa automática e quando ela vence (null = nada automático agora). */
export function nextAutomaticStep(a: Settings["automation"], o: AutomationOrder): { status: OrderStatus; due: Date } | null {
  const since = o.since.getTime();
  switch (o.status) {
    case "received": {
      if (o.paymentMethod === "online" && o.paymentStatus !== "paid") return null; // espera o pagamento online
      if (o.paymentMethod === "pix" && a.waitPixPayment && o.paymentStatus !== "paid") return null;
      return { status: "confirmed", due: new Date(since + a.confirmAfter * MIN) };
    }
    case "confirmed": {
      let due = since + a.preparingAfter * MIN;
      // Agendado: começa a preparar a tempo de ficar pronto (e chegar) no horário escolhido
      if (o.scheduledFor) {
        const lead = (a.readyAfter + (o.fulfillment === "delivery" ? a.deliveryMinutes : 0)) * MIN;
        due = Math.max(due, o.scheduledFor.getTime() - lead);
      }
      return { status: "preparing", due: new Date(due) };
    }
    case "preparing":
      return { status: o.fulfillment === "delivery" ? "out_for_delivery" : "ready_for_pickup", due: new Date(since + a.readyAfter * MIN) };
    case "out_for_delivery":
    case "ready_for_pickup":
      return a.autoDeliver ? { status: "delivered", due: new Date(since + a.deliveryMinutes * MIN) } : null;
    default:
      return null;
  }
}

