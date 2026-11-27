import { asc, sql } from "drizzle-orm";
import { requireStaff } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getSettings } from "@/lib/services/settings";
import { saveLoyaltyRulesAction, saveRewardAction, deleteRewardAction } from "../../actions/marketing";
import { ActionForm } from "@/components/admin/action-form";
import { AdminHeader, Panel, StatTile } from "@/components/admin/ui";
import { ConfirmButton } from "@/components/ui/confirm";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { centsToInput } from "@/lib/utils";

export const metadata = { title: "Fidelidade" };

export default async function LoyaltyAdmin() {
  await requireStaff("marketing");
  const [s, rewards, [stats]] = await Promise.all([
    getSettings(),
    db.select().from(schema.loyaltyRewards).orderBy(asc(schema.loyaltyRewards.pointsCost)),
    db
      .select({
        outstanding: sql<number>`coalesce(sum(${schema.loyaltyTransactions.remaining}) filter (where ${schema.loyaltyTransactions.type} = 'earn' and (${schema.loyaltyTransactions.expiresAt} is null or ${schema.loyaltyTransactions.expiresAt} > now())),0)::int`,
        redeemed: sql<number>`coalesce(-sum(${schema.loyaltyTransactions.points}) filter (where ${schema.loyaltyTransactions.type} = 'redeem'),0)::int`,
        members: sql<number>`count(distinct ${schema.loyaltyTransactions.userId})::int`,
      })
      .from(schema.loyaltyTransactions),
  ]);
  const l = s.loyalty;
  return (
    <div className="space-y-6">
      <AdminHeader title="Programa de fidelidade" description="Clientes cadastrados acumulam pontos em pedidos entregues e trocam por recompensas no checkout. Altere as regras a qualquer momento." />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile label="Pontos em circulação" value={String(stats?.outstanding ?? 0)} />
        <StatTile label="Pontos resgatados" value={String(stats?.redeemed ?? 0)} />
        <StatTile label="Clientes participantes" value={String(stats?.members ?? 0)} />
      </div>
      <Panel title="Regras de pontuação">
        <ActionForm action={saveLoyaltyRulesAction} submitLabel="Salvar regras">
          <Checkbox name="enabled" defaultChecked={l.enabled} label="Programa ativo" description="Quando desativado, pontos existentes são mantidos, mas não são acumulados nem resgatados." />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Pontos por R$ 1,00" htmlFor="ppr" hint="Calculado sobre produtos, após descontos (sem taxa de entrega).">
              <Input id="ppr" name="pointsPerReal" inputMode="decimal" defaultValue={String(l.pointsPerReal).replace(".", ",")} />
            </Field>
            <Field label="Validade dos pontos (dias)" htmlFor="exp" hint="0 = não expiram">
              <Input id="exp" name="expireDays" type="number" min={0} defaultValue={l.expireDays} />
            </Field>
            <Field label="Pedido mínimo para pontuar (R$)" htmlFor="mo">
              <Input id="mo" name="minOrder" inputMode="decimal" defaultValue={l.minOrderCents ? centsToInput(l.minOrderCents) : ""} />
            </Field>
            <Field label="Bônus de cadastro (pontos)" htmlFor="wb">
              <Input id="wb" name="welcomeBonus" type="number" min={0} defaultValue={l.welcomeBonus} />
            </Field>
          </div>
        </ActionForm>
      </Panel>
      <Panel title="Recompensas">
        <div className="space-y-4 divide-y divide-ink-200/60">
          {[...rewards, null].map((r) => (
            <div key={r?.id ?? "new"} className="flex flex-wrap items-end gap-2 pt-4 first:pt-0">
              {!r && <p className="w-full text-sm font-semibold text-ink-800">Nova recompensa</p>}
              <ActionForm action={saveRewardAction} submitLabel={r ? "Salvar" : "Adicionar"} submitSize="sm" submitVariant={r ? "secondary" : "primary"} resetOnSuccess={!r} className="grid flex-1 items-end gap-3 space-y-0 sm:grid-cols-2 lg:grid-cols-[1.4fr_1.6fr_7rem_10rem_7rem_auto_auto]">
                {r && <input type="hidden" name="id" value={r.id} />}
                <Field label="Nome" htmlFor={`rn-${r?.id}`}>
                  <Input id={`rn-${r?.id}`} name="name" defaultValue={r?.name} maxLength={80} />
                </Field>
                <Field label="Descrição" htmlFor={`rd-${r?.id}`}>
                  <Input id={`rd-${r?.id}`} name="description" defaultValue={r?.description ?? ""} maxLength={200} />
                </Field>
                <Field label="Pontos" htmlFor={`rp-${r?.id}`}>
                  <Input id={`rp-${r?.id}`} name="pointsCost" type="number" min={1} defaultValue={r?.pointsCost ?? 100} />
                </Field>
                <Field label="Tipo" htmlFor={`rt-${r?.id}`}>
                  <Select id={`rt-${r?.id}`} name="rewardType" defaultValue={r?.rewardType ?? "discount_fixed"}>
                    <option value="discount_fixed">Desconto em R$</option>
                    <option value="free_delivery">Entrega grátis</option>
                  </Select>
                </Field>
                <Field label="Valor (R$)" htmlFor={`rv-${r?.id}`}>
                  <Input id={`rv-${r?.id}`} name="value" inputMode="decimal" defaultValue={r?.valueCents ? centsToInput(r.valueCents) : ""} />
                </Field>
                <Checkbox name="active" defaultChecked={r?.active ?? true} label="Ativa" className="pb-3" />
              </ActionForm>
              {r && (
                <ActionForm action={deleteRewardAction} hideSubmit className="space-y-0">
                  <input type="hidden" name="id" value={r.id} />
                  <ConfirmButton submit variant="ghost" title={`Excluir "${r.name}"?`}>
                    Excluir
                  </ConfirmButton>
                </ActionForm>
              )}
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
