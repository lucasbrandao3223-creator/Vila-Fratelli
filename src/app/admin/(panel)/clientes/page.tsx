import Link from "next/link";
import { and, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { requireStaff } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getSettings } from "@/lib/services/settings";
import { AdminHeader, Table, th, td, Empty } from "@/components/admin/ui";
import { Input } from "@/components/ui/field";
import { Badge } from "@/components/ui/misc";
import { formatMoney, formatPhone, onlyDigits } from "@/lib/utils";
import { formatDate } from "@/lib/time";

export const metadata = { title: "Clientes" };

export default async function CustomersAdmin({ searchParams }: { searchParams: Promise<{ q?: string; pagina?: string }> }) {
  await requireStaff("customers");
  const sp = await searchParams;
  const s = await getSettings();
  const q = (sp.q ?? "").trim().slice(0, 80).replace(/[%_]/g, "");
  const page = Math.max(1, Number(sp.pagina) || 1);
  const digits = onlyDigits(q);
  const where = and(
    eq(schema.users.role, "customer"),
    isNull(schema.users.anonymizedAt),
    q ? or(ilike(schema.users.name, `%${q}%`), ilike(schema.users.email, `%${q}%`), ...(digits.length >= 4 ? [ilike(schema.users.phone, `%${digits}%`)] : [])) : undefined,
  );
  const rows = await db
    .select({
      u: schema.users,
      orders: sql<number>`(select count(*) from ${schema.orders} o where o.user_id = ${schema.users.id} and o.status <> 'canceled')::int`,
      spent: sql<number>`(select coalesce(sum(o.total_cents),0) from ${schema.orders} o where o.user_id = ${schema.users.id} and o.status <> 'canceled')::int`,
      last: sql<Date | null>`(select max(o.created_at) from ${schema.orders} o where o.user_id = ${schema.users.id})`,
    })
    .from(schema.users)
    .where(where)
    .orderBy(desc(schema.users.createdAt))
    .limit(50)
    .offset((page - 1) * 50);
  return (
    <div>
      <AdminHeader title="Clientes" description="Clientes com cadastro. Pedidos sem cadastro aparecem na tela de pedidos. Dados pessoais: acesso restrito a gerentes e administradores (LGPD)." />
      <form className="mb-5 flex gap-3 rounded-3xl border border-ink-200/70 bg-paper p-4" role="search">
        <Input name="q" defaultValue={q} placeholder="Nome, e-mail ou telefone" aria-label="Buscar clientes" />
        <button className="rounded-full border border-ink-200 px-5 font-semibold">Buscar</button>
      </form>
      {rows.length ? (
        <Table>
          <thead className="border-b border-ink-200/70 bg-cream-50">
            <tr>
              <th className={th}>Cliente</th>
              <th className={th}>Contato</th>
              <th className={th}>Pedidos</th>
              <th className={th}>Total gasto</th>
              <th className={th}>Último pedido</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-200/60">
            {rows.map(({ u, orders, spent, last }) => (
              <tr key={u.id}>
                <td className={td}>
                  <Link href={`/admin/clientes/${u.id}`} className="font-semibold text-ink-900 hover:text-rosso-600">
                    {u.name}
                  </Link>
                  <p className="text-xs text-ink-500">Desde {formatDate(u.createdAt, s.timezone)}</p>
                  {!u.active && <Badge tone="red">Bloqueado</Badge>}
                </td>
                <td className={td}>
                  <p>{u.email}</p>
                  <p className="text-xs text-ink-500">{formatPhone(u.phone)}</p>
                </td>
                <td className={`${td} tabular-nums`}>{orders}</td>
                <td className={`${td} tabular-nums`}>{formatMoney(Number(spent))}</td>
                <td className={td}>{last ? formatDate(last, s.timezone) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <Empty>Nenhum cliente encontrado.</Empty>
      )}
      <div className="mt-4 flex justify-center gap-3 text-sm">
        {page > 1 && <Link href={`?q=${encodeURIComponent(q)}&pagina=${page - 1}`} className="rounded-full border border-ink-200 px-4 py-2 font-semibold">← Anterior</Link>}
        {rows.length === 50 && <Link href={`?q=${encodeURIComponent(q)}&pagina=${page + 1}`} className="rounded-full border border-ink-200 px-4 py-2 font-semibold">Próxima →</Link>}
      </div>
    </div>
  );
}
