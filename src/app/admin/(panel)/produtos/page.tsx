import Image from "next/image";
import Link from "next/link";
import { asc } from "drizzle-orm";
import { Plus } from "lucide-react";
import { requireStaff } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { importRealMenuAction, toggleProductAction } from "../../actions/catalog";
import { menuImportSummary, realMenuImported } from "@/lib/services/menu-import";
import { getSettings } from "@/lib/services/settings";
import { can } from "@/lib/auth/permissions";
import { Panel } from "@/components/admin/ui";
import { Checkbox } from "@/components/ui/field";
import { ActionForm } from "@/components/admin/action-form";
import { AdminHeader, Table, th, td, Empty } from "@/components/admin/ui";
import { LinkButton } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { Input, Select } from "@/components/ui/field";
import { formatMoney, normalizeText } from "@/lib/utils";

export const metadata = { title: "Produtos" };

export default async function ProductsAdmin({ searchParams }: { searchParams: Promise<{ q?: string; categoria?: string; status?: string }> }) {
  const user = await requireStaff("catalog");
  const sp = await searchParams;
  const [s, imported] = await Promise.all([getSettings(), realMenuImported()]);
  const offerImport = can(user.role, "settings") && !imported;
  const sum = menuImportSummary();
  const [products, categories, sizes, prices] = await Promise.all([
    db.select().from(schema.products).orderBy(asc(schema.products.sortOrder), asc(schema.products.name)),
    db.select().from(schema.categories).orderBy(asc(schema.categories.sortOrder)),
    db.select().from(schema.sizes).orderBy(asc(schema.sizes.sortOrder)),
    db.select().from(schema.productPrices),
  ]);
  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const q = normalizeText(sp.q ?? "");
  const list = products.filter(
    (p) => (!q || normalizeText(p.name).includes(q)) && (!sp.categoria || p.categoryId === sp.categoria) && (!sp.status || (sp.status === "ativos" ? p.active : !p.active)),
  );
  return (
    <div>
      <AdminHeader title="Produtos" description="Cadastre sabores, bebidas e combos. Produtos inativos não aparecem no site." actions={<LinkButton href="/admin/produtos/novo" icon={<Plus className="size-4" />}>Novo produto</LinkButton>} />
      {offerImport && (
        <Panel
          title="Importar o cardápio real da Vila Fratelli"
          description={`${sum.products} produtos em ${sum.categories} categorias (${sum.withPhoto} com foto), copiados do cardápio digital da pizzaria na CityFoods: pizzas nos 4 tamanhos, bordas, adicionais, pratos, porções, lanches, bebidas e preços. Também preenche endereço, CNPJ, telefones e horários (18h às 23h59, todos os dias).`}
          className="mb-6 border-rosso-500/30 bg-rosso-50/40"
        >
          <ActionForm action={importRealMenuAction} submitLabel="Importar cardápio real">
            {s.meta.demoData ? null : <p className="text-sm font-semibold text-rosso-700">Atenção: o cardápio atual não está marcado como exemplo.</p>}
            <Checkbox name="confirm" label="Entendo que o cardápio atual (produtos, categorias, tamanhos, bordas e adicionais) será substituído pelo cardápio real." description="Pedidos já feitos não mudam. O cupom e a promoção de exemplo são desativados e os bairros de exemplo, removidos." />
          </ActionForm>
        </Panel>
      )}
      <form className="mb-5 grid gap-3 rounded-3xl border border-ink-200/70 bg-paper p-4 sm:grid-cols-[2fr_1fr_1fr_auto]" role="search">
        <Input name="q" defaultValue={sp.q} placeholder="Buscar por nome" aria-label="Buscar produtos" />
        <Select name="categoria" defaultValue={sp.categoria ?? ""} aria-label="Categoria">
          <option value="">Todas as categorias</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        <Select name="status" defaultValue={sp.status ?? ""} aria-label="Situação">
          <option value="">Ativos e inativos</option>
          <option value="ativos">Somente ativos</option>
          <option value="inativos">Somente inativos</option>
        </Select>
        <button className="rounded-full border border-ink-200 px-5 font-semibold">Filtrar</button>
      </form>
      {list.length ? (
        <Table>
          <thead className="border-b border-ink-200/70 bg-cream-50">
            <tr>
              <th className={th}>Produto</th>
              <th className={th}>Categoria</th>
              <th className={th}>Preço</th>
              <th className={th}>Situação</th>
              <th className={th}></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-200/60">
            {list.map((p) => {
              const pp = prices.filter((x) => x.productId === p.id);
              return (
                <tr key={p.id} className={p.active ? "" : "opacity-60"}>
                  <td className={td}>
                    <div className="flex items-center gap-3">
                      <div className="relative size-12 shrink-0 overflow-hidden rounded-xl bg-cream-200">{p.imageUrl && <Image src={p.imageUrl} alt="" fill sizes="48px" className="object-cover" />}</div>
                      <div>
                        <Link href={`/admin/produtos/${p.id}`} className="font-semibold text-ink-900 hover:text-rosso-600">
                          {p.name}
                        </Link>
                        <div className="mt-0.5 flex gap-1">
                          {p.featured && <Badge tone="amber">Destaque</Badge>}
                          {p.isNew && <Badge tone="dark">Novo</Badge>}
                          {p.type === "combo" && <Badge tone="outline">Combo</Badge>}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className={td}>{catName.get(p.categoryId)}</td>
                  <td className={`${td} tabular-nums`}>
                    {p.type === "pizza"
                      ? sizes
                          .filter((s) => pp.some((x) => x.sizeId === s.id))
                          .map((s) => (
                            <div key={s.id}>
                              <span className="text-ink-500">{s.name}:</span> {formatMoney(pp.find((x) => x.sizeId === s.id)!.priceCents)}
                            </div>
                          ))
                      : p.basePriceCents !== null
                        ? formatMoney(p.basePriceCents)
                        : "—"}
                  </td>
                  <td className={td}>
                    <ActionForm action={toggleProductAction} hideSubmit className="space-y-0">
                      <input type="hidden" name="id" value={p.id} />
                      <button className={p.active ? "rounded-full bg-basil-50 px-3 py-1 text-xs font-semibold text-basil-700" : "rounded-full bg-cream-200 px-3 py-1 text-xs font-semibold text-ink-600"} title="Clique para alternar">
                        {p.active ? "Ativo" : "Inativo"}
                      </button>
                    </ActionForm>
                  </td>
                  <td className={`${td} text-right`}>
                    <Link href={`/admin/produtos/${p.id}`} className="font-semibold text-rosso-600 hover:underline">
                      Editar
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      ) : (
        <Empty>Nenhum produto encontrado.</Empty>
      )}
    </div>
  );
}
