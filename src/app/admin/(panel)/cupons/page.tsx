import { asc, desc } from "drizzle-orm";
import { requireStaff } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getSettings } from "@/lib/services/settings";
import { saveCouponAction, deleteCouponAction } from "../../actions/marketing";
import { ActionForm } from "@/components/admin/action-form";
import { AdminHeader, Panel, Empty } from "@/components/admin/ui";
import { ConfirmButton } from "@/components/ui/confirm";
import { Badge } from "@/components/ui/misc";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { centsToInput, formatMoney } from "@/lib/utils";
import { formatDate, zonedParts } from "@/lib/time";

export const metadata = { title: "Cupons" };
type Coupon = typeof schema.coupons.$inferSelect;

function isoDay(d: Date | null, tz: string) {
  if (!d) return "";
  const p = zonedParts(d, tz);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

function CouponForm({ c, categories, tz }: { c?: Coupon; categories: { id: string; name: string }[]; tz: string }) {
  return (
    <ActionForm action={saveCouponAction} submitLabel={c ? "Salvar cupom" : "Criar cupom"} resetOnSuccess={!c}>
      {c && <input type="hidden" name="id" value={c.id} />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Código" htmlFor={`code-${c?.id}`} required>
          <Input id={`code-${c?.id}`} name="code" defaultValue={c?.code} maxLength={30} className="uppercase" placeholder="EX.: PIZZA10" />
        </Field>
        <Field label="Tipo de desconto" htmlFor={`dt-${c?.id}`}>
          <Select id={`dt-${c?.id}`} name="discountType" defaultValue={c?.discountType ?? "percent"}>
            <option value="percent">Percentual (%)</option>
            <option value="fixed">Valor fixo (R$)</option>
            <option value="free_delivery">Frete grátis</option>
          </Select>
        </Field>
        <Field label="Valor" htmlFor={`v-${c?.id}`} hint="% ou R$ (ignorado no frete grátis)">
          <Input id={`v-${c?.id}`} name="value" inputMode="decimal" defaultValue={c ? (c.discountType === "fixed" ? centsToInput(c.value) : String(c.value)) : ""} />
        </Field>
        <Field label="Descrição (mostrada ao cliente)" htmlFor={`d-${c?.id}`}>
          <Input id={`d-${c?.id}`} name="description" defaultValue={c?.description ?? ""} maxLength={160} />
        </Field>
        <Field label="Pedido mínimo (R$)" htmlFor={`mo-${c?.id}`}>
          <Input id={`mo-${c?.id}`} name="minOrder" inputMode="decimal" defaultValue={c?.minOrderCents ? centsToInput(c.minOrderCents) : ""} />
        </Field>
        <Field label="Desconto máximo (R$)" htmlFor={`md-${c?.id}`} hint="Opcional, para percentuais">
          <Input id={`md-${c?.id}`} name="maxDiscount" inputMode="decimal" defaultValue={centsToInput(c?.maxDiscountCents)} />
        </Field>
        <Field label="Limite total de usos" htmlFor={`mu-${c?.id}`} hint="Vazio = ilimitado">
          <Input id={`mu-${c?.id}`} name="maxUses" type="number" min={1} defaultValue={c?.maxUses ?? ""} />
        </Field>
        <Field label="Usos por cliente" htmlFor={`mc-${c?.id}`} hint="Vazio = ilimitado">
          <Input id={`mc-${c?.id}`} name="maxUsesPerCustomer" type="number" min={1} defaultValue={c ? (c.maxUsesPerCustomer ?? "") : 1} />
        </Field>
        <Field label="Válido a partir de" htmlFor={`s-${c?.id}`}>
          <Input id={`s-${c?.id}`} name="startsAt" type="date" defaultValue={isoDay(c?.startsAt ?? null, tz)} />
        </Field>
        <Field label="Válido até" htmlFor={`e-${c?.id}`}>
          <Input id={`e-${c?.id}`} name="endsAt" type="date" defaultValue={isoDay(c?.endsAt ?? null, tz)} />
        </Field>
      </div>
      <div>
        <p className="mb-1.5 text-sm font-semibold text-ink-800">Restringir a categorias (nenhuma = pedido inteiro)</p>
        <div className="flex flex-wrap gap-4">
          {categories.map((cat) => (
            <Checkbox key={cat.id} name="categoryIds" value={cat.id} defaultChecked={c?.categoryIds.includes(cat.id)} label={cat.name} />
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-6">
        <Checkbox name="active" defaultChecked={c?.active ?? true} label="Ativo" />
        <Checkbox name="firstOrderOnly" defaultChecked={c?.firstOrderOnly} label="Somente primeira compra" />
        <Checkbox name="requiresLogin" defaultChecked={c?.requiresLogin} label="Exige cliente logado" />
      </div>
    </ActionForm>
  );
}

export default async function CouponsAdmin() {
  await requireStaff("marketing");
  const [coupons, categories, s] = await Promise.all([
    db.select().from(schema.coupons).orderBy(desc(schema.coupons.createdAt)),
    db.select({ id: schema.categories.id, name: schema.categories.name }).from(schema.categories).orderBy(asc(schema.categories.sortOrder)),
    getSettings(),
  ]);
  const now = new Date();
  return (
    <div className="space-y-6">
      <AdminHeader title="Cupons" description="Todos os cupons são validados no servidor no momento do pedido: validade, limites de uso, valor mínimo e regras." />
      <Panel title="Novo cupom">
        <CouponForm categories={categories} tz={s.timezone} />
      </Panel>
      <Panel title="Cupons cadastrados">
        {coupons.length ? (
          <ul className="divide-y divide-ink-200/60">
            {coupons.map((c) => {
              const expired = c.endsAt && c.endsAt < now;
              const exhausted = c.maxUses !== null && c.usedCount >= c.maxUses;
              return (
                <li key={c.id} className="py-3">
                  <details>
                    <summary className="flex cursor-pointer flex-wrap items-center gap-3">
                      <span className="font-mono text-base font-bold text-ink-900">{c.code}</span>
                      <span className="text-sm text-ink-600">{c.discountType === "percent" ? `${c.value}%` : c.discountType === "fixed" ? formatMoney(c.value) : "Frete grátis"}</span>
                      {!c.active ? <Badge>Inativo</Badge> : expired ? <Badge tone="red">Expirado</Badge> : exhausted ? <Badge tone="amber">Esgotado</Badge> : <Badge tone="green">Ativo</Badge>}
                      <span className="text-xs text-ink-500">
                        {c.usedCount} uso(s){c.maxUses ? ` de ${c.maxUses}` : ""}
                        {c.endsAt ? ` · até ${formatDate(c.endsAt, s.timezone)}` : ""}
                      </span>
                      <span className="ml-auto text-sm font-semibold text-rosso-600">Editar</span>
                    </summary>
                    <div className="mt-4 rounded-2xl bg-cream-50 p-4">
                      <CouponForm c={c} categories={categories} tz={s.timezone} />
                      <ActionForm action={deleteCouponAction} hideSubmit className="mt-3 space-y-0">
                        <input type="hidden" name="id" value={c.id} />
                        <ConfirmButton submit variant="ghost" title={`Excluir cupom ${c.code}?`} description="Se o cupom já foi usado, ele será apenas desativado para preservar o histórico.">
                          Excluir cupom
                        </ConfirmButton>
                      </ActionForm>
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty>Nenhum cupom cadastrado.</Empty>
        )}
      </Panel>
    </div>
  );
}
