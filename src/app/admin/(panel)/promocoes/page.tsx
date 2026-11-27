import { asc, desc } from "drizzle-orm";
import { requireStaff } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getSettings } from "@/lib/services/settings";
import { savePromotionAction, deletePromotionAction } from "../../actions/marketing";
import { ActionForm } from "@/components/admin/action-form";
import { AdminHeader, Panel, Empty } from "@/components/admin/ui";
import { ConfirmButton } from "@/components/ui/confirm";
import { Badge } from "@/components/ui/misc";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { centsToInput, formatMoney } from "@/lib/utils";
import { WEEKDAYS_SHORT, formatDate, zonedParts } from "@/lib/time";

export const metadata = { title: "Promoções" };
type Promo = typeof schema.promotions.$inferSelect;

const day = (d: Date | null, tz: string) => {
  if (!d) return "";
  const p = zonedParts(d, tz);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
};

function PromoForm({ p, categories, products, tz }: { p?: Promo; categories: { id: string; name: string }[]; products: { id: string; name: string }[]; tz: string }) {
  return (
    <ActionForm action={savePromotionAction} submitLabel={p ? "Salvar promoção" : "Criar promoção"} resetOnSuccess={!p}>
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Nome" htmlFor={`n-${p?.id}`} required className="sm:col-span-2">
          <Input id={`n-${p?.id}`} name="name" defaultValue={p?.name} maxLength={80} />
        </Field>
        <Field label="Tipo" htmlFor={`t-${p?.id}`}>
          <Select id={`t-${p?.id}`} name="discountType" defaultValue={p?.discountType ?? "percent"}>
            <option value="percent">Percentual (%)</option>
            <option value="fixed">Valor fixo por item (R$)</option>
          </Select>
        </Field>
        <Field label="Valor" htmlFor={`v-${p?.id}`} required>
          <Input id={`v-${p?.id}`} name="value" inputMode="decimal" defaultValue={p ? (p.discountType === "fixed" ? centsToInput(p.value) : String(p.value)) : ""} />
        </Field>
        <Field label="Descrição" htmlFor={`d-${p?.id}`} className="sm:col-span-2 lg:col-span-4">
          <Textarea id={`d-${p?.id}`} name="description" defaultValue={p?.description ?? ""} maxLength={240} rows={2} />
        </Field>
        <Field label="Aplica-se a" htmlFor={`s-${p?.id}`}>
          <Select id={`s-${p?.id}`} name="scope" defaultValue={p?.scope ?? "category"}>
            <option value="all">Todo o cardápio</option>
            <option value="category">Categorias selecionadas</option>
            <option value="product">Produtos selecionados</option>
          </Select>
        </Field>
        <Field label="Início" htmlFor={`a-${p?.id}`}>
          <Input id={`a-${p?.id}`} name="startsAt" type="date" defaultValue={day(p?.startsAt ?? null, tz)} />
        </Field>
        <Field label="Fim" htmlFor={`b-${p?.id}`}>
          <Input id={`b-${p?.id}`} name="endsAt" type="date" defaultValue={day(p?.endsAt ?? null, tz)} />
        </Field>
        <Field label="Imagem do banner" htmlFor={`i-${p?.id}`} hint="Opcional">
          <input id={`i-${p?.id}`} name="image" type="file" accept="image/jpeg,image/png,image/webp" className="text-sm" />
        </Field>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold text-ink-800">Categorias</legend>
          <div className="flex flex-col gap-2">
            {categories.map((c) => (
              <Checkbox key={c.id} name="categoryIds" value={c.id} defaultChecked={p?.categoryIds.includes(c.id)} label={c.name} />
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold text-ink-800">Produtos</legend>
          <div className="flex max-h-48 flex-col gap-2 overflow-y-auto">
            {products.map((x) => (
              <Checkbox key={x.id} name="productIds" value={x.id} defaultChecked={p?.productIds.includes(x.id)} label={x.name} />
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold text-ink-800">Dias da semana (nenhum = todos)</legend>
          <div className="flex flex-wrap gap-3">
            {WEEKDAYS_SHORT.map((w, i) => (
              <Checkbox key={w} name="days" value={String(i)} defaultChecked={p?.daysOfWeek.includes(i)} label={w} />
            ))}
          </div>
        </fieldset>
      </div>
      <div className="flex flex-wrap gap-6">
        <Checkbox name="active" defaultChecked={p?.active ?? true} label="Ativa" />
        <Checkbox name="showOnHome" defaultChecked={p?.showOnHome ?? true} label="Destacar na página inicial" />
      </div>
    </ActionForm>
  );
}

export default async function PromotionsAdmin() {
  await requireStaff("marketing");
  const [promos, categories, products, s] = await Promise.all([
    db.select().from(schema.promotions).orderBy(desc(schema.promotions.createdAt)),
    db.select({ id: schema.categories.id, name: schema.categories.name }).from(schema.categories).orderBy(asc(schema.categories.sortOrder)),
    db.select({ id: schema.products.id, name: schema.products.name }).from(schema.products).orderBy(asc(schema.products.name)),
    getSettings(),
  ]);
  return (
    <div className="space-y-6">
      <AdminHeader title="Promoções" description="Descontos aplicados automaticamente nos preços do cardápio (sem cupom). Quando há mais de uma promoção válida, vale a de maior desconto. Combos: crie um produto do tipo Combo." />
      <Panel title="Nova promoção">
        <PromoForm categories={categories} products={products} tz={s.timezone} />
      </Panel>
      <Panel title="Promoções cadastradas">
        {promos.length ? (
          <ul className="divide-y divide-ink-200/60">
            {promos.map((p) => (
              <li key={p.id} className="py-3">
                <details>
                  <summary className="flex cursor-pointer flex-wrap items-center gap-3">
                    <span className="font-semibold text-ink-900">{p.name}</span>
                    <span className="text-sm text-ink-600">{p.discountType === "percent" ? `${p.value}%` : formatMoney(p.value)}</span>
                    <Badge tone={p.active ? "green" : "neutral"}>{p.active ? "Ativa" : "Inativa"}</Badge>
                    <span className="text-xs text-ink-500">
                      {p.daysOfWeek.length ? p.daysOfWeek.map((d) => WEEKDAYS_SHORT[d]).join(", ") : "Todos os dias"}
                      {p.endsAt ? ` · até ${formatDate(p.endsAt, s.timezone)}` : ""}
                    </span>
                    <span className="ml-auto text-sm font-semibold text-rosso-600">Editar</span>
                  </summary>
                  <div className="mt-4 rounded-2xl bg-cream-50 p-4">
                    <PromoForm p={p} categories={categories} products={products} tz={s.timezone} />
                    <ActionForm action={deletePromotionAction} hideSubmit className="mt-3 space-y-0">
                      <input type="hidden" name="id" value={p.id} />
                      <ConfirmButton submit variant="ghost" title={`Excluir "${p.name}"?`}>
                        Excluir promoção
                      </ConfirmButton>
                    </ActionForm>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Nenhuma promoção cadastrada.</Empty>
        )}
      </Panel>
    </div>
  );
}
