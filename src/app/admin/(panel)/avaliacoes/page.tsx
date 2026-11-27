import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { requireStaff } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getSettings } from "@/lib/services/settings";
import { moderateReviewAction } from "../../actions/admin-misc";
import { ActionForm } from "@/components/admin/action-form";
import { AdminHeader, Panel, Empty } from "@/components/admin/ui";
import { Badge, Stars } from "@/components/ui/misc";
import { Textarea } from "@/components/ui/field";
import { formatDateTime } from "@/lib/time";
import { cn } from "@/lib/utils";

export const metadata = { title: "Avaliações" };
const TABS = { pending: "Pendentes", approved: "Publicadas", rejected: "Ocultadas" } as const;

export default async function ReviewsAdmin({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireStaff("reviews");
  const sp = await searchParams;
  const status = (Object.keys(TABS) as (keyof typeof TABS)[]).find((k) => k === sp.status) ?? "pending";
  const s = await getSettings();
  const rows = await db
    .select({ r: schema.reviews, number: schema.orders.number, orderId: schema.orders.id })
    .from(schema.reviews)
    .innerJoin(schema.orders, eq(schema.orders.id, schema.reviews.orderId))
    .where(eq(schema.reviews.status, status))
    .orderBy(desc(schema.reviews.createdAt))
    .limit(100);
  return (
    <div className="space-y-6">
      <AdminHeader title="Avaliações" description="Somente clientes com pedido entregue podem avaliar. Publique as avaliações após revisar (remova apenas conteúdo ofensivo ou dados pessoais — avaliações negativas legítimas devem ser mantidas)." />
      <nav className="flex gap-2" aria-label="Filtro">
        {Object.entries(TABS).map(([k, v]) => (
          <Link key={k} href={`/admin/avaliacoes?status=${k}`} aria-current={k === status ? "page" : undefined} className={cn("rounded-full px-4 py-2 text-sm font-semibold", k === status ? "bg-ink-900 text-cream-50" : "bg-paper text-ink-700 ring-1 ring-ink-200")}>
            {v}
          </Link>
        ))}
      </nav>
      {rows.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {rows.map(({ r, number, orderId }) => (
            <Panel key={r.id}>
              <div className="flex flex-wrap items-center gap-3">
                <Stars value={r.rating} />
                <span className="font-semibold text-ink-900">{r.displayName}</span>
                <Link href={`/admin/pedidos/${orderId}`} className="text-sm text-rosso-600 hover:underline">
                  Pedido #{number}
                </Link>
                <span className="text-xs text-ink-500">{formatDateTime(r.createdAt, s.timezone)}</span>
                <Badge tone={r.status === "approved" ? "green" : r.status === "rejected" ? "red" : "amber"}>{TABS[r.status]}</Badge>
              </div>
              <p className="mt-3 text-ink-700">{r.comment || <em className="text-ink-400">Sem comentário</em>}</p>
              <ActionForm action={moderateReviewAction} hideSubmit className="mt-4">
                <input type="hidden" name="id" value={r.id} />
                <Textarea name="reply" defaultValue={r.reply ?? ""} placeholder="Resposta pública (opcional)" rows={2} maxLength={600} aria-label="Resposta" />
                <div className="flex flex-wrap gap-2">
                  <button name="status" value="approved" className="rounded-full bg-basil-600 px-4 py-2 text-sm font-semibold text-white hover:bg-basil-700">
                    {r.status === "approved" ? "Salvar resposta" : "Publicar"}
                  </button>
                  {r.status !== "rejected" && (
                    <button name="status" value="rejected" className="rounded-full px-4 py-2 text-sm font-semibold text-ink-600 ring-1 ring-ink-200 hover:bg-cream-100">
                      Ocultar
                    </button>
                  )}
                </div>
              </ActionForm>
            </Panel>
          ))}
        </div>
      ) : (
        <Empty>Nenhuma avaliação {TABS[status].toLowerCase()}.</Empty>
      )}
    </div>
  );
}
