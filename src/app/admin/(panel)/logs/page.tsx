import Link from "next/link";
import { desc, eq, ne } from "drizzle-orm";
import { requireStaff } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getSettings } from "@/lib/services/settings";
import { AdminHeader, Table, th, td, Empty } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/time";

export const metadata = { title: "Registro de atividades" };
const PER = 100;

export default async function LogsAdmin({ searchParams }: { searchParams: Promise<{ pagina?: string; aba?: string }> }) {
  await requireStaff("logs");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.pagina) || 1);
  const s = await getSettings();
  const tab = sp.aba === "notificacoes" ? "notificacoes" : "atividades";
  const [logs, notifs] = await Promise.all([
    tab === "atividades" ? db.select().from(schema.auditLogs).where(ne(schema.auditLogs.entity, "access")).orderBy(desc(schema.auditLogs.createdAt)).limit(PER).offset((page - 1) * PER) : Promise.resolve([]),
    tab === "notificacoes"
      ? db.select({ n: schema.notifications, number: schema.orders.number }).from(schema.notifications).leftJoin(schema.orders, eq(schema.orders.id, schema.notifications.orderId)).orderBy(desc(schema.notifications.createdAt)).limit(PER)
      : Promise.resolve([]),
  ]);
  return (
    <div>
      <AdminHeader title="Registros" description="Quem fez o quê no painel (ações administrativas) e o resultado das notificações automáticas. Erros técnicos do servidor são registrados nos logs da hospedagem." />
      <nav className="mb-4 flex gap-2 text-sm">
        <Link href="?aba=atividades" className={tab === "atividades" ? "rounded-full bg-ink-900 px-4 py-2 font-semibold text-cream-50" : "rounded-full px-4 py-2 font-semibold ring-1 ring-ink-200"}>Atividades</Link>
        <Link href="?aba=notificacoes" className={tab === "notificacoes" ? "rounded-full bg-ink-900 px-4 py-2 font-semibold text-cream-50" : "rounded-full px-4 py-2 font-semibold ring-1 ring-ink-200"}>Notificações</Link>
      </nav>
      {tab === "atividades" ? (
        logs.length ? (
          <Table>
            <thead className="border-b border-ink-200/70 bg-cream-50">
              <tr>
                <th className={th}>Quando</th>
                <th className={th}>Quem</th>
                <th className={th}>Ação</th>
                <th className={th}>Detalhes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-200/60">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className={`${td} whitespace-nowrap`}>{formatDateTime(l.createdAt, s.timezone)}</td>
                  <td className={td}>{l.userName ?? "—"}</td>
                  <td className={td}>
                    <code className="rounded bg-cream-100 px-1.5 py-0.5 text-xs">{l.action}</code> <span className="text-ink-500">{l.entity}</span>
                  </td>
                  <td className={`${td} max-w-md truncate font-mono text-xs text-ink-600`}>{l.details ? JSON.stringify(l.details) : ""}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Empty>Nenhuma atividade registrada.</Empty>
        )
      ) : notifs.length ? (
        <Table>
          <thead className="border-b border-ink-200/70 bg-cream-50">
            <tr>
              <th className={th}>Quando</th>
              <th className={th}>Canal</th>
              <th className={th}>Pedido</th>
              <th className={th}>Resultado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-200/60">
            {notifs.map(({ n, number }) => (
              <tr key={n.id}>
                <td className={td}>{formatDateTime(n.createdAt, s.timezone)}</td>
                <td className={td}>{n.channel} · {n.template}</td>
                <td className={td}>{number ? `#${number}` : "—"}</td>
                <td className={td}>
                  {n.status}
                  {n.error && <p className="text-xs text-rosso-600">{n.error}</p>}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <Empty>Nenhuma notificação enviada.</Empty>
      )}
      {tab === "atividades" && logs.length === PER && (
        <div className="mt-4 text-center">
          <Link href={`?pagina=${page + 1}`} className="rounded-full border border-ink-200 px-4 py-2 text-sm font-semibold">
            Mais antigos →
          </Link>
        </div>
      )}
    </div>
  );
}
