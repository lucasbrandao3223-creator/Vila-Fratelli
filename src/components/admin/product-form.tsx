"use client";
import Image from "next/image";
import { useState } from "react";
import { ActionForm } from "./action-form";
import { saveProductAction } from "@/app/admin/actions/catalog";
import { Field, Input, Select, Textarea, Checkbox } from "@/components/ui/field";
import { Panel } from "./ui";
import { centsToInput } from "@/lib/utils";

type Opt = { id: string; name: string };
export type ProductFormData = {
  id?: string;
  name: string;
  slug: string;
  description: string;
  ingredients: string[];
  categoryId: string;
  type: "pizza" | "simple" | "combo";
  basePriceCents: number | null;
  prices: Record<string, number>;
  prepTimeMinutes: number | null;
  imageUrl: string | null;
  imageAlt: string | null;
  allowHalf: boolean;
  active: boolean;
  featured: boolean;
  isNew: boolean;
  tags: string[];
  sortOrder: number;
  groupIds: string[];
  combo: { slots: { label: string; sizeId: string; categoryIds: string[]; maxFlavors: number }[]; includes: string[] } | null;
};

export function ProductForm({ product, categories, sizes, groups }: { product: ProductFormData; categories: (Opt & { kind: string })[]; sizes: (Opt & { maxFlavors: number })[]; groups: (Opt & { kind: string })[] }) {
  const [type, setType] = useState(product.type);
  const [preview, setPreview] = useState<string | null>(product.imageUrl);
  const [slotCount, setSlotCount] = useState(Math.max(1, product.combo?.slots.length ?? 1));
  const pizzaCats = categories.filter((c) => c.kind === "pizza");

  return (
    <ActionForm action={saveProductAction} submitLabel={product.id ? "Salvar alterações" : "Cadastrar produto"} className="space-y-6">
      {product.id && <input type="hidden" name="id" value={product.id} />}
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Panel title="Informações">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nome" htmlFor="name" required className="sm:col-span-2">
                <Input id="name" name="name" defaultValue={product.name} maxLength={80} required />
              </Field>
              <Field label="Tipo" htmlFor="type" hint="Pizza: preço por tamanho e meio a meio. Combo: preço fixo com escolha de sabores.">
                <Select id="type" name="type" value={type} onChange={(e) => setType(e.target.value as typeof type)}>
                  <option value="pizza">Pizza (sabor)</option>
                  <option value="simple">Produto simples (bebida etc.)</option>
                  <option value="combo">Combo</option>
                </Select>
              </Field>
              <Field label="Categoria" htmlFor="categoryId" required>
                <Select id="categoryId" name="categoryId" defaultValue={product.categoryId}>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Descrição" htmlFor="description" className="sm:col-span-2">
                <Textarea id="description" name="description" defaultValue={product.description} maxLength={600} rows={3} />
              </Field>
              {type === "pizza" && (
                <Field label="Ingredientes" htmlFor="ingredients" hint="Separados por vírgula. O cliente poderá remover qualquer um." className="sm:col-span-2">
                  <Input id="ingredients" name="ingredients" defaultValue={product.ingredients.join(", ")} maxLength={1000} />
                </Field>
              )}
              <Field label="Tempo de preparo (min)" htmlFor="prep" hint="Opcional — exibido no cardápio.">
                <Input id="prep" name="prepTimeMinutes" type="number" min={0} max={600} defaultValue={product.prepTimeMinutes ?? ""} />
              </Field>
              <Field label="Etiquetas" htmlFor="tags" hint='Ex.: vegetariana, picante (separadas por vírgula)'>
                <Input id="tags" name="tags" defaultValue={product.tags.join(", ")} maxLength={300} />
              </Field>
            </div>
          </Panel>

          <Panel title="Preços" description="Use vírgula para centavos, ex.: 49,90.">
            {type === "pizza" ? (
              sizes.length ? (
                <div className="grid gap-4 sm:grid-cols-3">
                  {sizes.map((s) => (
                    <Field key={s.id} label={s.name} htmlFor={`price_${s.id}`} hint="Vazio = não vende neste tamanho">
                      <Input id={`price_${s.id}`} name={`price_${s.id}`} inputMode="decimal" placeholder="0,00" defaultValue={centsToInput(product.prices[s.id])} />
                    </Field>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-rosso-700">Cadastre tamanhos em “Categorias e opções” antes de cadastrar pizzas.</p>
              )
            ) : (
              <Field label="Preço" htmlFor="basePrice" required>
                <Input id="basePrice" name="basePrice" inputMode="decimal" placeholder="0,00" defaultValue={centsToInput(product.basePriceCents)} className="max-w-40" />
              </Field>
            )}
          </Panel>

          {type === "combo" && (
            <Panel title="Composição do combo" description="Pizzas que o cliente escolhe + itens inclusos (texto informativo).">
              <div className="space-y-4">
                {Array.from({ length: slotCount }).map((_, i) => {
                  const slot = product.combo?.slots[i];
                  return (
                    <div key={i} className="grid gap-3 rounded-2xl border border-ink-200 p-4 sm:grid-cols-3">
                      <Field label={`Pizza ${i + 1} — rótulo`} htmlFor={`slot_label_${i}`}>
                        <Input id={`slot_label_${i}`} name={`slot_label_${i}`} defaultValue={slot?.label ?? (i === 0 ? "Pizza grande" : "")} maxLength={60} />
                      </Field>
                      <Field label="Tamanho" htmlFor={`slot_size_${i}`}>
                        <Select id={`slot_size_${i}`} name={`slot_size_${i}`} defaultValue={slot?.sizeId ?? sizes[sizes.length - 1]?.id}>
                          {sizes.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <Field label="Máx. sabores" htmlFor={`slot_max_${i}`}>
                        <Input id={`slot_max_${i}`} name={`slot_max_${i}`} type="number" min={1} max={4} defaultValue={slot?.maxFlavors ?? 2} />
                      </Field>
                      <div className="sm:col-span-3">
                        <p className="mb-1.5 text-sm font-semibold text-ink-800">Categorias permitidas (nenhuma = todas)</p>
                        <div className="flex flex-wrap gap-4">
                          {pizzaCats.map((c) => (
                            <Checkbox key={c.id} name={`slot_cats_${i}`} value={c.id} defaultChecked={slot?.categoryIds.includes(c.id)} label={c.name} />
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div className="flex gap-2">
                  {slotCount < 6 && (
                    <button type="button" onClick={() => setSlotCount((n) => n + 1)} className="rounded-full border border-ink-200 px-4 py-2 text-sm font-semibold">
                      + Adicionar pizza
                    </button>
                  )}
                  {slotCount > 0 && (
                    <button type="button" onClick={() => setSlotCount((n) => n - 1)} className="rounded-full px-4 py-2 text-sm font-semibold text-ink-500">
                      Remover última
                    </button>
                  )}
                </div>
                <Field label="Itens inclusos" htmlFor="includes" hint="Um por linha. Ex.: Refrigerante 2 litros">
                  <Textarea id="includes" name="includes" defaultValue={product.combo?.includes.join("\n") ?? ""} rows={2} maxLength={600} />
                </Field>
              </div>
            </Panel>
          )}

          {groups.length > 0 && type !== "combo" && (
            <Panel title="Bordas e adicionais" description="Grupos de opções oferecidos neste produto.">
              <div className="flex flex-wrap gap-5">
                {groups.map((g) => (
                  <Checkbox key={g.id} name="groupIds" value={g.id} defaultChecked={product.groupIds.includes(g.id)} label={g.name} />
                ))}
              </div>
            </Panel>
          )}
        </div>

        <div className="space-y-6">
          <Panel title="Situação">
            <div className="space-y-3">
              <Checkbox name="active" defaultChecked={product.active} label="Ativo (visível no cardápio)" />
              <Checkbox name="featured" defaultChecked={product.featured} label="Destaque na página inicial" />
              <Checkbox name="isNew" defaultChecked={product.isNew} label="Marcar como novidade" />
              {type === "pizza" && <Checkbox name="allowHalf" defaultChecked={product.allowHalf} label="Permite meio a meio" />}
              <Field label="Ordem de exibição" htmlFor="sortOrder" hint="Menor aparece primeiro.">
                <Input id="sortOrder" name="sortOrder" type="number" min={0} max={10000} defaultValue={product.sortOrder} className="max-w-28" />
              </Field>
              <Field label="Endereço da página (slug)" htmlFor="slug" hint="Gerado automaticamente a partir do nome.">
                <Input id="slug" name="slug" defaultValue={product.slug} maxLength={80} />
              </Field>
            </div>
          </Panel>
          <Panel title="Foto">
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-cream-200">
              {preview ? (
                preview.startsWith("blob:") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={preview} alt="" className="size-full object-cover" />
                ) : (
                  <Image src={preview} alt="" fill sizes="400px" className="object-cover" />
                )
              ) : (
                <p className="grid size-full place-items-center text-sm text-ink-500">Sem foto</p>
              )}
            </div>
            <input
              type="file"
              name="image"
              accept="image/jpeg,image/png,image/webp"
              className="mt-3 block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-ink-900 file:px-4 file:py-2 file:font-semibold file:text-cream-50"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setPreview(URL.createObjectURL(f));
              }}
              aria-label="Enviar foto"
            />
            <p className="mt-2 text-xs text-ink-500">JPG, PNG ou WebP até 8 MB. A imagem é otimizada automaticamente.</p>
            <Field label="Descrição da imagem (acessibilidade)" htmlFor="imageAlt" className="mt-3">
              <Input id="imageAlt" name="imageAlt" defaultValue={product.imageAlt ?? ""} maxLength={160} />
            </Field>
            {product.imageUrl && <Checkbox name="removeImage" label="Remover foto atual" className="mt-3" />}
          </Panel>
        </div>
      </div>
    </ActionForm>
  );
}
