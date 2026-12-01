import { desc, inArray } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { getSettings } from "@/lib/services/settings";
import { orderFilters } from "@/lib/services/order-filters";
import { PAYMENT_LABELS, PAYMENT_STATUS_LABELS, STATUS_LABELS } from "@/lib/services/orders";
import { audit } from "@/lib/services/audit";
import { formatDateTime } from "@/lib/time";

/**
 * Planilha (CSV) dos pedidos com os mesmos filtros da tela de Pedidos.
 * Separador ";" e vírgula decimal: abre direto no Excel em português e no Google Planilhas.
 * Tem dados de clientes: só gerente e administrador (LGPD), e cada exportação fica registrada.
 */
export async function GET(req: Request) {
  const user = await requireStaff("customers");
  const s = await getSettings();
  const sp = Object.fromEntries(new URL(req.url).searchParams) as Record<string, string>;
  const { where } = orderFilters(sp, s.timezone, "todos");
  const orders = await db.select().from(schema.orders).where(where).orderBy(desc(schema.orders.createdAt)).limit(20000);
  const items = orders.length ? await db.select().from(schema.orderItems).where(inArray(schema.orderItems.orderId, orders.map((o) => o.id))) : [];
  const byOrder = new Map<string, string[]>();
  for (const it of items) byOrder.set(it.orderId, [...(byOrder.get(it.orderId) ?? []), `${it.quantity}x ${it.name}${it.details.sizeName ? ` (${it.details.sizeName})` : ""}`]);

  const money = (c: number) => (c / 100).toFixed(2).replace(".", ",");
  const cell = (v: unknown) => {
    const t = String(v ?? "");
    // evita fórmulas maliciosas ao abrir no Excel (CSV injection)
    const safe = /^[=+\-@\t\r]/.test(t) ? `'${t}` : t;
    return /[";\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const header = ["Pedido", "Data", "Status", "Cliente", "Telefone", "Tipo", "Bairro", "Endereço", "Pagamento", "Situação do pagamento", "Subtotal", "Entrega", "Desconto", "Total", "Cupom", "Itens", "Observações"];
  const rows = orders.map((o) => [
    o.number,
    formatDateTime(o.createdAt, s.timezone),
    STATUS_LABELS[o.status],
    o.customerName,
    o.customerPhone,
    o.fulfillment === "delivery" ? "Entrega" : "Retirada",
    o.neighborhoodName ?? "",
    o.fulfillment === "delivery" ? `${o.street ?? ""}, ${o.addressNumber ?? ""}${o.complement ? ` - ${o.complement}` : ""}` : "",
    PAYMENT_LABELS[o.paymentMethod],
    PAYMENT_STATUS_LABELS[o.paymentStatus],
    money(o.subtotalCents),
    money(o.deliveryFeeCents),
    money(o.discountCents),
    money(o.totalCents),
    o.couponCode ?? "",
    (byOrder.get(o.id) ?? []).join(" | "),
    o.notes ?? "",
  ]);
  const csv = "﻿" + [header, ...rows].map((r) => r.map(cell).join(";")).join("\r\n");
  await audit(user, "orders_export", "order", null, { count: orders.length, filters: { status: sp.status ?? "todos", de: sp.de ?? null, ate: sp.ate ?? null } });
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="pedidos-vila-fratelli-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
