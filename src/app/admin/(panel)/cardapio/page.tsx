import { asc } from "drizzle-orm";
import { requireStaff } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { saveCategoryAction, deleteCategoryAction, saveSizeAction, deleteSizeAction, saveGroupAction, deleteGroupAction, saveOptionAction, deleteOptionAction } from "../../actions/catalog";
import { ActionForm } from "@/components/admin/action-form";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { ConfirmButton } from "@/components/ui/confirm";
import { Checkbox, Input, Select } from "@/components/ui/field";
import { centsToInput } from "@/lib/utils";

export const metadata = { title: "Categorias e opções" };

const lbl = "mb-1 block text-xs font-semibold text-ink-600";

function CategoryRow({ c, nextOrder }: { c?: typeof schema.categories.$inferSelect; nextOrder: number }) {
  return (
    <ActionForm action={saveCategoryAction} submitLabel={c ? "Salvar" : "Adicionar"} submitSize="sm" submitVariant={c ? "secondary" : "primary"} resetOnSuccess={!c} className="grid items-end gap-3 space-y-0 sm:grid-cols-[1.4fr_2fr_1fr_5rem_auto_auto]">
      {c && <input type="hidden" name="id" value={c.id} />}
      <label>
        <span className={lbl}>Nome</span>
        <Input name="name" defaultValue={c?.name} maxLength={60} required />
      </label>
      <label>
        <span className={lbl}>Descrição</span>
        <Input name="description" defaultValue={c?.description ?? ""} maxLength={200} />
      </label>
      <label>
        <span className={lbl}>Tipo</span>
        <Select name="kind" defaultValue={c?.kind ?? "pizza"}>
          <option value="pizza">Sabores de pizza</option>
          <option value="other">Outros</option>
        </Select>
      </label>
      <label>
        <span className={lbl}>Ordem</span>
        <Input name="sortOrder" type="number" min={0} defaultValue={c?.sortOrder ?? nextOrder} />
      </label>
      <Checkbox name="active" defaultChecked={c?.active ?? true} label="Ativa" className="pb-3" />
    </ActionForm>
  );
}

export default async function MenuConfig() {
  await requireStaff("catalog");
  const [categories, sizes, groups, options, links, productNames] = await Promise.all([
    db.select().from(schema.categories).orderBy(asc(schema.categories.sortOrder)),
    db.select().from(schema.sizes).orderBy(asc(schema.sizes.sortOrder)),
    db.select().from(schema.optionGroups).orderBy(asc(schema.optionGroups.sortOrder)),
    db.select().from(schema.options).orderBy(asc(schema.options.sortOrder), asc(schema.options.name)),
    db.select().from(schema.productOptionGroups),
    db.select({ id: schema.products.id, name: schema.products.name }).from(schema.products),
  ]);


  const productName = new Map(productNames.map((p) => [p.id, p.name]));
  const usage = (gid: string) => links.filter((l) => l.groupId === gid).map((l) => productName.get(l.productId) ?? "");
  // Grupos usados por um único produto (ex.: "Tamanho — Fritas") são variações; o resto são bordas/adicionais compartilhados
  const isVariation = (g: (typeof groups)[number]) => g.kind === "other" && usage(g.id).length <= 1 && /—/.test(g.name);
  const shared = groups.filter((g) => !isVariation(g));
  const variations = groups.filter(isVariation);
  const renderGroup = (g: (typeof groups)[number] | null) => (

        <Panel
          key={g?.id ?? "new"}
          title={g ? g.name : "Novo grupo de opções"}
          description={g ? `${g.kind === "crust" ? "Borda" : g.kind === "extra" ? "Adicionais" : "Outros"} · cliente escolhe de ${g.minSelect} a ${g.maxSelect}` : "Ex.: Bordas recheadas (máx. 1), Adicionais (máx. 5)."}
          actions={
            g && (
              <ActionForm action={deleteGroupAction} hideSubmit className="space-y-0">
                <input type="hidden" name="id" value={g.id} />
                <ConfirmButton submit variant="ghost" title={`Excluir grupo "${g.name}"?`} description="Todas as opções do grupo serão excluídas.">
                  Excluir grupo
                </ConfirmButton>
              </ActionForm>
            )
          }
        >
          <ActionForm action={saveGroupAction} submitLabel={g ? "Salvar grupo" : "Criar grupo"} submitSize="sm" submitVariant={g ? "secondary" : "primary"} resetOnSuccess={!g} className="grid items-end gap-3 space-y-0 sm:grid-cols-[2fr_1fr_6rem_6rem_5rem_auto_auto_auto]">
            {g && <input type="hidden" name="id" value={g.id} />}
            <label>
              <span className={lbl}>Nome do grupo</span>
              <Input name="name" defaultValue={g?.name} maxLength={60} required />
            </label>
            <label>
              <span className={lbl}>Tipo</span>
              <Select name="kind" defaultValue={g?.kind ?? "extra"}>
                <option value="crust">Borda</option>
                <option value="extra">Adicionais</option>
                <option value="other">Outro</option>
              </Select>
            </label>
            <label>
              <span className={lbl}>Mínimo</span>
              <Input name="minSelect" type="number" min={0} defaultValue={g?.minSelect ?? 0} />
            </label>
            <label>
              <span className={lbl}>Máximo</span>
              <Input name="maxSelect" type="number" min={1} defaultValue={g?.maxSelect ?? 1} />
            </label>
            <label>
              <span className={lbl}>Ordem</span>
              <Input name="sortOrder" type="number" min={0} defaultValue={g?.sortOrder ?? groups.length + 1} />
            </label>
            <Checkbox name="active" defaultChecked={g?.active ?? true} label="Ativo" className="pb-3" />
            <Checkbox name="applyAllPizzas" label="Aplicar a todas as pizzas" className="pb-3" />
          </ActionForm>

          {g && (
            <div className="mt-5 space-y-3 border-t border-ink-200/60 pt-4">
              <p className="text-sm font-semibold text-ink-800">Opções {sizes.length > 0 && <span className="font-normal text-ink-500">— preço por tamanho é opcional (vazio = usa o preço padrão)</span>}</p>
              {[...options.filter((o) => o.groupId === g.id), null].map((o) => (
                <div key={o?.id ?? "new"} className="flex flex-wrap items-end gap-2">
                  <ActionForm action={saveOptionAction} submitLabel={o ? "Salvar" : "Adicionar"} submitSize="sm" submitVariant={o ? "secondary" : "primary"} resetOnSuccess={!o} className="flex flex-1 flex-wrap items-end gap-3 space-y-0">
                    {o && <input type="hidden" name="id" value={o.id} />}
                    <input type="hidden" name="groupId" value={g.id} />
                    <label className="min-w-40 flex-1">
                      <span className={lbl}>{o ? "Opção" : "Nova opção"}</span>
                      <Input name="name" defaultValue={o?.name} maxLength={60} required />
                    </label>
                    <label className="w-28">
                      <span className={lbl}>Preço padrão</span>
                      <Input name="price" inputMode="decimal" defaultValue={centsToInput(o?.priceCents ?? 0)} />
                    </label>
                    {sizes.map((s) => (
                      <label key={s.id} className="w-28">
                        <span className={lbl}>{s.name}</span>
                        <Input name={`size_${s.id}`} inputMode="decimal" placeholder="—" defaultValue={o?.pricesBySize?.[s.id] !== undefined ? centsToInput(o.pricesBySize[s.id]) : ""} />
                      </label>
                    ))}
                    <label className="w-20">
                      <span className={lbl}>Ordem</span>
                      <Input name="sortOrder" type="number" min={0} defaultValue={o?.sortOrder ?? 0} />
                    </label>
                    <Checkbox name="active" defaultChecked={o?.active ?? true} label="Ativa" className="pb-3" />
                  </ActionForm>
                  {o && (
                    <ActionForm action={deleteOptionAction} hideSubmit className="space-y-0">
                      <input type="hidden" name="id" value={o.id} />
                      <ConfirmButton submit variant="ghost" title={`Excluir "${o.name}"?`}>
                        Excluir
                      </ConfirmButton>
                    </ActionForm>
                  )}
                </div>
              ))}
            </div>
          )}
        </Panel>
  );
  const collapsible = (g: (typeof groups)[number]) => {
    const used = usage(g.id);
    const count = options.filter((o) => o.groupId === g.id).length;
    return (
      <details key={g.id} className="group rounded-3xl border border-ink-200/70 bg-paper shadow-soft open:shadow-lift">
        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-5 py-4">
          <span>
            <span className="font-semibold text-ink-900">{g.name}</span>
            <span className="ml-2 text-sm text-ink-500">
              {g.kind === "crust" ? "Borda" : g.kind === "extra" ? "Adicionais" : "Outros"} · {count} opç{count === 1 ? "ão" : "ões"} · {used.length ? `em ${used.length} produto${used.length > 1 ? "s" : ""}` : "não usado"}
              {!g.active && " · inativo"}
            </span>
          </span>
          <span className="text-sm font-semibold text-rosso-600 group-open:hidden">Editar</span>
          <span className="hidden text-sm font-semibold text-ink-500 group-open:inline">Fechar</span>
        </summary>
        <div className="border-t border-ink-200/60 px-1 pb-1">{renderGroup(g)}</div>
      </details>
    );
  };

  return (
    <div className="space-y-6">
      <AdminHeader title="Categorias e opções" description="Organize o cardápio: categorias, tamanhos de pizza, bordas recheadas e adicionais." />

      <Panel title="Categorias" description='Categorias do tipo "Sabores de pizza" podem ser combinadas em meio a meio.'>
        <div className="space-y-4 divide-y divide-ink-200/60">
          {categories.map((c) => (
            <div key={c.id} className="flex flex-wrap items-end gap-2 pt-4 first:pt-0">
              <div className="min-w-0 flex-1">
                <CategoryRow c={c} nextOrder={categories.length + 1} />
              </div>
              <ActionForm action={deleteCategoryAction} hideSubmit className="space-y-0">
                <input type="hidden" name="id" value={c.id} />
                <ConfirmButton submit variant="ghost" title={`Excluir "${c.name}"?`} description="Só é possível excluir categorias sem produtos.">
                  Excluir
                </ConfirmButton>
              </ActionForm>
            </div>
          ))}
          <div className="pt-4">
            <p className="mb-2 text-sm font-semibold text-ink-800">Nova categoria</p>
            <CategoryRow nextOrder={categories.length + 1} />
          </div>
        </div>
      </Panel>

      <Panel title="Tamanhos de pizza" description="Cada sabor tem um preço por tamanho (definido no cadastro do produto). “Máx. sabores” controla o meio a meio.">
        <div className="space-y-4 divide-y divide-ink-200/60">
          {[...sizes, null].map((s) => (
            <div key={s?.id ?? "new"} className="flex flex-wrap items-end gap-2 pt-4 first:pt-0">
              {!s && <p className="w-full text-sm font-semibold text-ink-800">Novo tamanho</p>}
              <ActionForm action={saveSizeAction} submitLabel={s ? "Salvar" : "Adicionar"} submitSize="sm" submitVariant={s ? "secondary" : "primary"} resetOnSuccess={!s} className="grid flex-1 items-end gap-3 space-y-0 sm:grid-cols-[1.5fr_1fr_1fr_1fr_5rem_auto_auto]">
                {s && <input type="hidden" name="id" value={s.id} />}
                <label>
                  <span className={lbl}>Nome</span>
                  <Input name="name" defaultValue={s?.name} maxLength={40} required />
                </label>
                <label>
                  <span className={lbl}>Fatias</span>
                  <Input name="slices" type="number" min={1} defaultValue={s?.slices ?? ""} />
                </label>
                <label>
                  <span className={lbl}>Diâmetro (cm)</span>
                  <Input name="diameterCm" type="number" min={10} defaultValue={s?.diameterCm ?? ""} />
                </label>
                <label>
                  <span className={lbl}>Máx. sabores</span>
                  <Input name="maxFlavors" type="number" min={1} max={4} defaultValue={s?.maxFlavors ?? 1} />
                </label>
                <label>
                  <span className={lbl}>Ordem</span>
                  <Input name="sortOrder" type="number" min={0} defaultValue={s?.sortOrder ?? sizes.length + 1} />
                </label>
                <Checkbox name="active" defaultChecked={s?.active ?? true} label="Ativo" className="pb-3" />
              </ActionForm>
              {s && (
                <ActionForm action={deleteSizeAction} hideSubmit className="space-y-0">
                  <input type="hidden" name="id" value={s.id} />
                  <ConfirmButton submit variant="ghost" title={`Excluir tamanho "${s.name}"?`} description="Os preços de todos os sabores nesse tamanho serão apagados. Para ocultar temporariamente, desative.">
                    Excluir
                  </ConfirmButton>
                </ActionForm>
              )}
            </div>
          ))}
        </div>
      </Panel>

      <section aria-labelledby="grupos-titulo" className="space-y-3">
        <h2 id="grupos-titulo" className="font-display text-2xl font-semibold text-ink-900">
          Bordas e adicionais <span className="text-base font-normal text-ink-500">({shared.length})</span>
        </h2>
        {shared.map(collapsible)}
        <details className="rounded-3xl border border-dashed border-ink-300 bg-paper">
          <summary className="cursor-pointer list-none px-5 py-4 font-semibold text-rosso-600">+ Criar novo grupo de opções</summary>
          <div className="px-1 pb-1">{renderGroup(null)}</div>
        </details>
      </section>
      {variations.length > 0 && (
        <section aria-labelledby="variacoes-titulo" className="space-y-3">
          <h2 id="variacoes-titulo" className="font-display text-2xl font-semibold text-ink-900">
            Variações de produtos <span className="text-base font-normal text-ink-500">({variations.length})</span>
          </h2>
          <p className="text-sm text-ink-600">Opções de um produto só, como meia/inteira nas porções e tamanho dos sucos. Também dá para editar dentro de cada produto.</p>
          {variations.map(collapsible)}
        </section>
      )}
    </div>
  );
}
