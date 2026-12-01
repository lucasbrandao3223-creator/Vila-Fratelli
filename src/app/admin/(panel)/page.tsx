import Link from "next/link";
import { sql } from "drizzle-orm";
import { CheckCircle2, Circle } from "lucide-react";
import { requireStaff } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { db, schema } from "@/lib/db";
import { getSettings } from "@/lib/services/settings";
import { advanceDueOrders } from "@/lib/services/order-automation";
import { getDashboard, PERIOD_LABELS, type Period } from "@/lib/services/dashboard";
import { PAYMENT_LABELS, STATUS_LABELS } from "@/lib/services/orders";
import { setupChecklist } from "@/lib/settings-schema";
import { AdminHeader, Panel, StatTile, OrderStatusBadge, Empty } from "@/components/admin/ui";
import { RevenueChart } from "@/components/admin/bar-chart";
import { formatMoney, cn } from "@/lib/utils";
import { formatTime } from "@/lib/time";

export const metadata = { title: "Dashboard" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ periodo?: string }> }) {
  const user = await requireStaff("dashboard");
  const sp = await searchParams;
  const period: Period = (["hoje", "7d", "30d", "mes"] as const).find((p) => p === sp.periodo) ?? "7d";
  const s = await getSettings();
  await advanceDueOrders({ settings: s });
  const [d, counts] = await Promise.all([
    getDashboard(period, s.timezone),
    db.execute<{ n: number; h: number; p: number }>(sql`select (select count(*) from ${schema.neighborhoods} where active)::int as n, (select count(*) from ${schema.businessHours})::int as h, (select count(*) from ${schema.products} where active)::int as p`),
  ]);
  const c = counts.rows[0]!;
  const checklist = setupChecklist(s, { neighborhoods: Number(c.n), hours: Number(c.h), products: Number(c.p) && !s.meta.demoData ? Number(c.p) : 0 });
  const missing = checklist.filter((i) => !i.done);
  const totalPay = d.byPayment.reduce((a, b) => a + Number(b.n), 0);

  return (
    <div className="space-y-6">
      <AdminHeader
        title="Dashboard"
        description={`Olá, ${user.name.split(" ")[0]}! Resumo de ${PERIOD_LABELS[period].toLowerCase()}.`}
        actions={
          <nav className="flex rounded-full border border-ink-200 bg-paper p-1 text-sm" aria-label="Período">
            {(Object.keys(PERIOD_LABELS) as Period[]).map((p) => (
              <Link key={p} href={`/admin?periodo=${p}`} aria-current={p === period ? "page" : undefined} className={cn("rounded-full px-3 py-1.5 font-semibold", p === period ? "bg-ink-900 text-cream-50" : "text-ink-600 hover:text-ink-900")}>
                {PERIOD_LABELS[p]}
              </Link>
            ))}
          </nav>
        }
      />

      {missing.length > 0 && can(user.role, "settings") && (
        <Panel title="Antes de publicar" description="Itens que ainda precisam ser configurados. Nenhuma informação da pizzaria é inventada pelo sistema.">
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {checklist.map((i) => (
              <li key={i.label}>
                <Link href={i.href} className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm hover:bg-cream-100">
                  {i.done ? <CheckCircle2 className="size-4 text-basil-600" /> : <Circle className="size-4 text-ink-300" />}
                  <span className={i.done ? "text-ink-400 line-through" : "font-medium text-ink-800"}>{i.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Faturamento" value={formatMoney(d.revenue)} hint="Pedidos não cancelados" />
        <StatTile label="Pedidos" value={String(d.count)} hint={d.canceled ? `${d.canceled} cancelado(s) no período` : "Nenhum cancelamento"} />
        <StatTile label="Ticket médio" value={formatMoney(d.avgTicket)} />
        <StatTile label="Pedidos em andamento" value={String(d.pending)} hint="Agora, todos os períodos" href="/admin/pedidos?status=ativos" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Panel title="Faturamento por dia">{d.count ? <RevenueChart data={d.days} /> : <Empty>Sem pedidos no período.</Empty>}</Panel>
        <Panel title="Mais vendidos">
          {d.top.length ? (
            <ol className="space-y-2.5">
              {d.top.map((t, i) => (
                <li key={t.name} className="flex items-center gap-3 text-sm">
                  <span className="w-5 text-right font-semibold text-ink-400 tabular-nums">{i + 1}</span>
                  <span className="flex-1 truncate font-medium text-ink-800">{t.name}</span>
                  <span className="text-ink-500 tabular-nums">{t.qty} un.</span>
                  <span className="w-24 text-right font-semibold text-ink-900 tabular-nums">{formatMoney(Number(t.revenue))}</span>
                </li>
              ))}
            </ol>
          ) : (
            <Empty>Sem vendas no período.</Empty>
          )}
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Panel title="Pedidos em andamento" actions={<Link href="/admin/pedidos" className="text-sm font-semibold text-rosso-600 hover:underline">Ver todos</Link>}>
          {d.recent.length ? (
            <ul className="divide-y divide-ink-200/70">
              {d.recent.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/pedidos/${o.id}`} className="flex flex-wrap items-center gap-3 py-3 text-sm hover:bg-cream-50">
                    <span className="font-display text-base font-semibold text-ink-900">#{o.number}</span>
                    <span className="flex-1 truncate text-ink-700">{o.customerName}</span>
                    <span className="text-ink-500">{formatTime(o.createdAt, s.timezone)}</span>
                    <OrderStatusBadge status={o.status} label={STATUS_LABELS[o.status]} />
                    <span className="w-24 text-right font-semibold tabular-nums">{formatMoney(o.totalCents)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Nenhum pedido em andamento.</Empty>
          )}
        </Panel>
        <Panel title="Desempenho do período">
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink-600">Novos clientes cadastrados</dt>
              <dd className="font-semibold">{d.newCustomers}</dd>
            </div>
            {d.byFulfillment.map((f) => (
              <div key={f.key} className="flex justify-between">
                <dt className="text-ink-600">{f.key === "delivery" ? "Entregas" : "Retiradas"}</dt>
                <dd className="font-semibold">{f.n}</dd>
              </div>
            ))}
          </dl>
          {totalPay > 0 && (
            <div className="mt-5 border-t border-ink-200/70 pt-4">
              <p className="mb-2 text-xs font-semibold tracking-wide text-ink-500 uppercase">Formas de pagamento</p>
              <ul className="space-y-2 text-sm">
                {d.byPayment.map((p) => (
                  <li key={p.key}>
                    <div className="flex justify-between">
                      <span className="text-ink-700">{PAYMENT_LABELS[p.key]}</span>
                      <span className="tabular-nums">
                        {p.n} · {Math.round((Number(p.n) / totalPay) * 100)}%
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-cream-200">
                      <div className="h-full rounded-full bg-rosso-500" style={{ width: `${(Number(p.n) / totalPay) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
