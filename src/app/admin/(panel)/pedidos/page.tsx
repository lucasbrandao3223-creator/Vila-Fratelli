import Link from "next/link";
import { ChevronRight, Download } from "lucide-react";
import { can } from "@/lib/auth/permissions";
import { desc, sql } from "drizzle-orm";
import { requireStaff } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getSettings } from "@/lib/services/settings";
import { PAYMENT_LABELS, PAYMENT_STATUS_LABELS, STATUS_LABELS } from "@/lib/services/orders";
import { AdminHeader, Table, th, td, OrderStatusBadge, PaymentBadge, Empty } from "@/components/admin/ui";
import { AutoRefresh } from "@/components/admin/auto-refresh";
import { advanceDueOrders } from "@/lib/services/order-automation";
import { orderFilters } from "@/lib/services/order-filters";
import { Input, Select } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { formatMoney, formatPhone } from "@/lib/utils";
import { formatDateTime, formatSlotLabel } from "@/lib/time";

export const metadata = { title: "Pedidos" };
const PER_PAGE = 30;

export default async function OrdersAdmin({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireStaff("orders");
  const canExport = can(user.role, "customers");
  const sp = await searchParams;
  const s = await getSettings();
  await advanceDueOrders({ settings: s });
  const page = Math.max(1, Number(sp.pagina) || 1);
  const { status, where } = orderFilters(sp, s.timezone);

  const [rows, countRows, [latest]] = await Promise.all([
    db.select().from(schema.orders).where(where).orderBy(desc(schema.orders.createdAt)).limit(PER_PAGE).offset((page - 1) * PER_PAGE),
    db.select({ n: sql<number>`count(*)::int` }).from(schema.orders).where(where),
    db.select({ max: sql<number>`coalesce(max(${schema.orders.number}),0)::int` }).from(schema.orders),
  ]);
  const n = Number(countRows[0]?.n ?? 0);
  const pages = Math.max(1, Math.ceil(n / PER_PAGE));
  const qs = (p: number) => {
    const u = new URLSearchParams(Object.entries({ ...sp, pagina: String(p) }).filter(([, v]) => v) as [string, string][]);
    return `?${u}`;
  };

  return (
    <div>
      <AdminHeader title="Pedidos" description={`${n} pedido(s) encontrados.`} actions={
          <div className="flex flex-wrap items-center gap-2">
            {canExport && (
              <a href={`/admin/exportar/pedidos?${new URLSearchParams(Object.entries({ q: sp.q ?? "", status: sp.status ?? "todos", de: sp.de ?? "", ate: sp.ate ?? "" }).filter(([, v]) => v)).toString()}`} className="inline-flex items-center gap-1.5 rounded-full border border-ink-200 bg-paper px-3 py-1.5 text-xs font-semibold text-ink-700 hover:bg-cream-100">
                <Download className="size-3.5" /> Exportar planilha
              </a>
            )}
            <AutoRefresh latest={Number(latest?.max ?? 0)} />
          </div>
        } />
      {sp.excluido && /^\d+$/.test(sp.excluido) && <p className="mb-4 rounded-2xl bg-basil-50 px-4 py-3 text-sm font-semibold text-basil-700" role="status">Pedido #{sp.excluido} excluído.</p>}
      <form className="mb-5 grid gap-3 rounded-3xl border border-ink-200/70 bg-paper p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]" role="search">
        <Input name="q" defaultValue={sp.q ?? ""} placeholder="Nº do pedido, nome ou telefone" aria-label="Buscar pedidos" />
        <Select name="status" defaultValue={status} aria-label="Status">
          <option value="ativos">Em andamento</option>
          <option value="todos">Todos</option>
          {Object.entries(STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        <Input type="date" name="de" defaultValue={sp.de} aria-label="De" />
        <Input type="date" name="ate" defaultValue={sp.ate} aria-label="Até" />
        <Button type="submit" variant="secondary">
          Filtrar
        </Button>
      </form>

      {rows.length ? (
        <>
          {/* Celular: cada pedido é um cartão inteiro clicável */}
          <ul className="space-y-3 md:hidden">
            {rows.map((o) => (
              <li key={o.id}>
                <Link href={`/admin/pedidos/${o.id}`} className="block rounded-3xl border border-ink-200/70 bg-paper p-4 shadow-soft active:bg-cream-50">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-display text-lg font-semibold text-ink-900">#{o.number}</p>
                      <p className="text-xs text-ink-500">{formatDateTime(o.createdAt, s.timezone)}</p>
                    </div>
                    <OrderStatusBadge status={o.status} label={STATUS_LABELS[o.status]} />
                  </div>
                  {o.scheduledFor && <p className="mt-1 text-xs font-semibold text-rosso-600">Agendado: {formatSlotLabel(o.scheduledFor, s.timezone)}</p>}
                  <p className="mt-3 font-medium text-ink-800">{o.customerName}</p>
                  <p className="text-sm text-ink-600">
                    {o.fulfillment === "delivery" ? `Entrega · ${o.neighborhoodName}` : "Retirada"} · {PAYMENT_LABELS[o.paymentMethod]}
                  </p>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-lg font-semibold text-ink-900 tabular-nums">{formatMoney(o.totalCents)}</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-rosso-500 px-4 py-2 text-sm font-semibold text-white">
                      Abrir pedido <ChevronRight className="size-4" />
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          {/* Computador: tabela; a linha inteira abre o pedido */}
          <Table className="hidden md:block">
            <thead className="border-b border-ink-200/70 bg-cream-50">
              <tr>
                <th className={th}>Pedido</th>
                <th className={th}>Cliente</th>
                <th className={th}>Entrega</th>
                <th className={th}>Pagamento</th>
                <th className={th}>Status</th>
                <th className={`${th} text-right`}>Total</th>
                <th className={th}>
                  <span className="sr-only">Abrir</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-200/60">
              {rows.map((o) => (
                <tr key={o.id} className="relative cursor-pointer hover:bg-cream-50">
                  <td className={td}>
                    {/* o ::after deste link cobre a linha toda */}
                    <Link href={`/admin/pedidos/${o.id}`} className="font-display text-base font-semibold text-ink-900 after:absolute after:inset-0 after:content-[''] hover:text-rosso-600">
                      #{o.number}
                    </Link>
                    <p className="text-xs text-ink-500">{formatDateTime(o.createdAt, s.timezone)}</p>
                    {o.scheduledFor && <p className="text-xs font-semibold text-rosso-600">Agendado: {formatSlotLabel(o.scheduledFor, s.timezone)}</p>}
                  </td>
                  <td className={td}>
                    <p className="font-medium text-ink-800">{o.customerName}</p>
                    <p className="text-xs text-ink-500">{formatPhone(o.customerPhone)}</p>
                  </td>
                  <td className={td}>{o.fulfillment === "delivery" ? <span>{o.neighborhoodName}</span> : <span className="text-ink-600">Retirada</span>}</td>
                  <td className={td}>
                    <p>{PAYMENT_LABELS[o.paymentMethod]}</p>
                    <PaymentBadge status={o.paymentStatus} label={PAYMENT_STATUS_LABELS[o.paymentStatus]} />
                  </td>
                  <td className={td}>
                    <OrderStatusBadge status={o.status} label={STATUS_LABELS[o.status]} />
                  </td>
                  <td className={`${td} text-right font-semibold tabular-nums`}>{formatMoney(o.totalCents)}</td>
                  <td className={`${td} text-right`}>
                    <span aria-hidden className="inline-flex items-center gap-1 rounded-full bg-rosso-500 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white">
                      Abrir <ChevronRight className="size-3.5" />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </>
      ) : (
        <Empty>Nenhum pedido encontrado com esses filtros.</Empty>
      )}
      {pages > 1 && (
        <nav className="mt-5 flex items-center justify-center gap-3 text-sm" aria-label="Paginação">
          {page > 1 && <Link href={qs(page - 1)} className="rounded-full border border-ink-200 px-4 py-2 font-semibold">← Anterior</Link>}
          <span className="text-ink-500">
            Página {page} de {pages}
          </span>
          {page < pages && <Link href={qs(page + 1)} className="rounded-full border border-ink-200 px-4 py-2 font-semibold">Próxima →</Link>}
        </nav>
      )}
    </div>
  );
}
