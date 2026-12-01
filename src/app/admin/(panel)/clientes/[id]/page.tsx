import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { ChevronLeft } from "lucide-react";
import { requireStaff } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getSettings } from "@/lib/services/settings";
import { customerStats, userAddresses, userOrders, favoriteProductIds } from "@/lib/services/customers";
import { getBalance } from "@/lib/services/loyalty";
import { STATUS_LABELS, PAYMENT_LABELS } from "@/lib/services/orders";
import { adjustPointsAction } from "../../../actions/marketing";
import { toggleCustomerAction } from "../../../actions/admin-misc";
import { ActionForm } from "@/components/admin/action-form";
import { AdminHeader, Panel, StatTile, OrderStatusBadge, Empty } from "@/components/admin/ui";
import { Input } from "@/components/ui/field";
import { Badge } from "@/components/ui/misc";
import { ConfirmButton } from "@/components/ui/confirm";
import { formatMoney, formatPhone } from "@/lib/utils";
import { formatDate, formatDateTime } from "@/lib/time";
import { uuid } from "@/lib/validation/schemas";
import { ResetLinkButton } from "@/components/admin/reset-link";

export const metadata = { title: "Cliente" };

export default async function CustomerDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff("customers");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const u = await db.query.users.findFirst({ where: and(eq(schema.users.id, id), eq(schema.users.role, "customer")) });
  if (!u) notFound();
  const [s, orders, stats, addresses, favIds, balance] = await Promise.all([getSettings(), userOrders(id, 100), customerStats(id), userAddresses(id), favoriteProductIds(id), getBalance(id)]);
  const favNames = favIds.length ? (await db.select({ id: schema.products.id, name: schema.products.name }).from(schema.products)).filter((p) => favIds.includes(p.id)) : [];
  return (
    <div className="space-y-6">
      <Link href="/admin/clientes" className="inline-flex items-center gap-1 text-sm font-semibold text-ink-600 hover:text-rosso-600">
        <ChevronLeft className="size-4" /> Clientes
      </Link>
      <AdminHeader
        title={u.name}
        description={`${u.email} · ${formatPhone(u.phone)} · cliente desde ${formatDate(u.createdAt, s.timezone)}`}
        actions={
          <ActionForm action={toggleCustomerAction} hideSubmit className="space-y-0">
            <input type="hidden" name="id" value={u.id} />
            <ConfirmButton submit variant="secondary" danger={u.active} title={u.active ? "Bloquear este cliente?" : "Reativar este cliente?"} description={u.active ? "A pessoa não conseguirá entrar na conta. Pedidos sem login continuam possíveis." : undefined} confirmLabel={u.active ? "Bloquear" : "Reativar"}>
              {u.active ? "Bloquear conta" : "Reativar conta"}
            </ConfirmButton>
          </ActionForm>
        }
      />
      <div className="grid gap-4 sm:grid-cols-4">
        <StatTile label="Pedidos" value={String(stats.orders)} />
        <StatTile label="Total gasto" value={formatMoney(stats.spentCents)} />
        <StatTile label="Ticket médio" value={formatMoney(stats.orders ? Math.round(stats.spentCents / stats.orders) : 0)} />
        <StatTile label="Pontos" value={String(balance)} />
      </div>
      {u.active && !u.anonymizedAt && (
        <Panel title="Senha do cliente">
          <ResetLinkButton userId={u.id} phone={u.phone ?? ""} firstName={u.name.split(" ")[0] ?? ""} />
        </Panel>
      )}
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Panel title="Histórico de compras">
          {orders.length ? (
            <ul className="divide-y divide-ink-200/60">
              {orders.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                  <Link href={`/admin/pedidos/${o.id}`} className="font-display text-base font-semibold hover:text-rosso-600">
                    #{o.number}
                  </Link>
                  <span className="text-ink-500">{formatDateTime(o.createdAt, s.timezone)}</span>
                  <span className="flex-1 truncate text-ink-700">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</span>
                  <span className="text-ink-500">{PAYMENT_LABELS[o.paymentMethod]}</span>
                  <OrderStatusBadge status={o.status} label={STATUS_LABELS[o.status]} />
                  <span className="w-24 text-right font-semibold tabular-nums">{formatMoney(o.totalCents)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Nenhum pedido.</Empty>
          )}
        </Panel>
        <div className="space-y-6">
          <Panel title="Preferências">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-ink-500">Recebe promoções</dt><dd>{u.marketingOptIn ? <Badge tone="green">Sim</Badge> : <Badge>Não</Badge>}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-500">Prefere</dt><dd>{u.preferences.favoriteFulfillment === "pickup" ? "Retirada" : u.preferences.favoriteFulfillment === "delivery" ? "Entrega" : "—"}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-500">Pagamento preferido</dt><dd>{u.preferences.favoritePayment ? PAYMENT_LABELS[u.preferences.favoritePayment as schema.PaymentMethod] : "—"}</dd></div>
              {u.preferences.notes && <div><dt className="text-ink-500">Observações</dt><dd className="mt-1 rounded-xl bg-cream-100 p-2">{u.preferences.notes}</dd></div>}
              <div><dt className="text-ink-500">Sabores favoritos</dt><dd className="mt-1">{favNames.length ? favNames.map((f) => f.name).join(", ") : "—"}</dd></div>
            </dl>
          </Panel>
          <Panel title="Endereços">
            {addresses.length ? (
              <ul className="space-y-2 text-sm">
                {addresses.map((a) => (
                  <li key={a.id}>
                    <strong>{a.label}:</strong> {a.street}, {a.number}{a.complement ? ` — ${a.complement}` : ""} · {a.neighborhoodName}
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Nenhum endereço salvo.</Empty>
            )}
          </Panel>
          <Panel title="Creditar pontos" description="Use para cortesias ou correções. Fica registrado no histórico.">
            <ActionForm action={adjustPointsAction} submitLabel="Creditar" submitSize="sm" resetOnSuccess>
              <input type="hidden" name="userId" value={u.id} />
              <div className="grid gap-3 sm:grid-cols-[6rem_1fr]">
                <Input name="points" type="number" min={1} placeholder="Pontos" aria-label="Pontos" />
                <Input name="reason" placeholder="Motivo" maxLength={120} aria-label="Motivo" />
              </div>
            </ActionForm>
          </Panel>
        </div>
      </div>
    </div>
  );
}
