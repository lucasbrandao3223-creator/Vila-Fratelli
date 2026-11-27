import type { Metadata } from "next";
import { Gift } from "lucide-react";
import { requireCustomer } from "@/lib/auth/session";
import { getLoyaltySummary } from "@/lib/services/loyalty";
import { getSettings } from "@/lib/services/settings";
import { EmptyState } from "@/components/ui/misc";
import { formatDate, formatDateTime } from "@/lib/time";
import { formatMoney, cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Fidelidade", robots: { index: false } };

export default async function LoyaltyPage() {
  const user = await requireCustomer("/conta/fidelidade");
  const s = await getSettings();
  if (!s.loyalty.enabled) return <EmptyState icon={<Gift className="size-7" />} title="Programa de fidelidade em breve" description="Quando estiver ativo, seus pedidos entregues passarão a acumular pontos." />;
  const { balance, history, rewards, nextExpiry } = await getLoyaltySummary(user.id);
  return (
    <div className="space-y-8">
      <div className="relative overflow-hidden rounded-3xl bg-rosso-500 p-7 text-white shadow-lift">
        <p className="text-sm font-semibold tracking-wide text-white/75 uppercase">Seu saldo</p>
        <p className="mt-1 font-display text-5xl font-semibold">{balance} pontos</p>
        <p className="mt-3 max-w-lg text-sm text-white/85">
          Você ganha {s.loyalty.pointsPerReal} ponto{s.loyalty.pointsPerReal === 1 ? "" : "s"} a cada R$ 1,00 em produtos{s.loyalty.minOrderCents ? ` (pedidos a partir de ${formatMoney(s.loyalty.minOrderCents)})` : ""}, creditados quando o pedido é entregue.
          {s.loyalty.expireDays ? ` Os pontos valem por ${s.loyalty.expireDays} dias.` : ""}
        </p>
        {nextExpiry?.expiresAt && <p className="mt-2 text-xs text-white/70">{nextExpiry.points} pontos vencem em {formatDate(nextExpiry.expiresAt, s.timezone)}.</p>}
      </div>
      <section>
        <h2 className="mb-4 text-2xl font-semibold text-ink-900">Recompensas</h2>
        {rewards.length ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {rewards.map((r) => {
              const pct = Math.min(100, Math.round((balance / r.pointsCost) * 100));
              return (
                <div key={r.id} className="rounded-3xl border border-ink-200/70 bg-paper p-5 shadow-soft">
                  <p className="font-semibold text-ink-900">{r.name}</p>
                  {r.description && <p className="mt-1 text-sm text-ink-600">{r.description}</p>}
                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-cream-200" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                    <div className="h-full rounded-full bg-rosso-500" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="mt-2 text-xs text-ink-500">{balance >= r.pointsCost ? "Disponível — use no checkout!" : `${r.pointsCost - balance} pontos para resgatar (${r.pointsCost} no total)`}</p>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-ink-500">Nenhuma recompensa disponível no momento.</p>
        )}
      </section>
      <section>
        <h2 className="mb-4 text-2xl font-semibold text-ink-900">Histórico</h2>
        {history.length ? (
          <ul className="divide-y divide-ink-200/70 rounded-3xl border border-ink-200/70 bg-paper">
            {history.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <div>
                  <p className="font-medium text-ink-800">{h.description}</p>
                  <p className="text-xs text-ink-500">{formatDateTime(h.createdAt, s.timezone)}</p>
                </div>
                <span className={cn("font-bold tabular-nums", h.points > 0 ? "text-basil-700" : "text-rosso-600")}>
                  {h.points > 0 ? "+" : ""}
                  {h.points}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-500">Seus pontos aparecerão aqui após o primeiro pedido entregue.</p>
        )}
      </section>
    </div>
  );
}
