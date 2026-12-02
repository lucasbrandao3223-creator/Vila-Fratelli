/** Marca gravada nas observações quando o pedido foi feito sem bairros cadastrados e sem taxa padrão. */
export const FEE_TO_CONFIRM_NOTE = "[Taxa de entrega a combinar com o cliente]";

/** A taxa de entrega deste pedido ainda está a combinar? (some quando a equipe edita a taxa no pedido) */
export const deliveryFeeToConfirm = (o: { fulfillment: string; deliveryFeeCents: number; notes: string | null }) =>
  o.fulfillment === "delivery" && o.deliveryFeeCents === 0 && !!o.notes?.startsWith(FEE_TO_CONFIRM_NOTE);
