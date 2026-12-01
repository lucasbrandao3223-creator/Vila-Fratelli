import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { and, desc, eq, gte, ilike, inArray, lt, or, sql, type SQL } from "drizzle-orm";
import { requireStaff } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getSettings } from "@/lib/services/settings";
import { PAYMENT_LABELS, PAYMENT_STATUS_LABELS, STATUS_LABELS } from "@/lib/services/orders";
import { AdminHeader, Table, th, td, OrderStatusBadge, PaymentBadge, Empty } from "@/components/admin/ui";
import { AutoRefresh } from "@/components/admin/auto-refresh";
import { advanceDueOrders } from "@/lib/services/order-automation";
import { Input, Select } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { formatMoney, onlyDigits, formatPhone } from "@/lib/utils";
import { formatDateTime, formatSlotLabel, zonedToUtc } from "@/lib/time";

export const metadata = { title: "Pedidos" };
const PER_PAGE = 30;

export default async function OrdersAdmin({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("orders");
  const sp = await searchParams;
  const s = await getSettings();
  await advanceDueOrders({ settings: s });
  const page = Math.max(1, Number(sp.pagina) || 1);
  const conds: SQL[] = [];
  const status = sp.status ?? "ativos";
  if (status === "ativos") conds.push(inArray(schema.orders.status, ["received", "confirmed", "preparing", "out_for_delivery", "ready_for_pickup"]));
  else if (status !== "todos" && status in STATUS_LABELS) conds.push(eq(schema.orders.status, status as schema.OrderStatus));
  const q = (sp.q ?? "").trim().slice(0, 80);
  if (q) {
    const n = Number(q.replace(/^#/, ""));
    const digits = onlyDigits(q);
    const or_: SQL[] = [ilike(schema.orders.customerName, `%${q.replace(/[%_]/g, "")}%`)];
    if (Number.isInteger(n) && n > 0 && n < 2 ** 31) or_.push(eq(schema.orders.number, n));
    if (digits.length >= 4) or_.push(ilike(schema.orders.customerPhone, `%${digits}%`));
    conds.push(or(...or_)!);
  }
  const parseDay = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v.split("-").map(Number) : null);
  const from = parseDay(sp.de);
  const to = parseDay(sp.ate);
  if (from) conds.push(gte(schema.orders.createdAt, zonedToUtc(from[0]!, from[1]!, from[2]!, 0, 0, s.timezone)));
  if (to) conds.push(lt(schema.orders.createdAt, new Date(zonedToUtc(to[0]!, to[1]!, to[2]!, 0, 0, s.timezone).getTime() + 86_400_000)));
  const where = conds.length ? and(...conds) : undefined;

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
      <AdminHeader title="Pedidos" description={`${n} pedido(s) encontrados.`} actions={<AutoRefresh latest={Number(latest?.max ?? 0)} />} />
      <form className="mb-5 grid gap-3 rounded-3xl border border-ink-200/70 bg-paper p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]" role="search">
        <Input name="q" defaultValue={q} placeholder="Nº do pedido, nome ou telefone" aria-label="Buscar pedidos" />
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
