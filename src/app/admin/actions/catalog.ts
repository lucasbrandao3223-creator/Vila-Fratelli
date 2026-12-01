"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { and, eq, ne, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireStaff } from "@/lib/auth/session";
import { audit } from "@/lib/services/audit";
import { saveImage, UploadError } from "@/lib/services/storage";
import { fieldErrors, uuid } from "@/lib/validation/schemas";
import { parseMoney, slugify } from "@/lib/utils";
import type { AdminState } from "@/components/admin/action-form";

const bool = (fd: FormData, k: string) => fd.get(k) === "on";
const money = (label: string) =>
  z
    .string()
    .trim()
    .transform((v, ctx) => {
      const c = parseMoney(v);
      if (c === null || c < 0 || c > 10_000_00) {
        ctx.addIssue({ code: "custom", message: `${label}: valor inválido.` });
        return z.NEVER;
      }
      return c;
    });

function revalidateCatalog() {
  revalidatePath("/", "layout");
}

async function uniqueSlug(base: string, exceptId?: string) {
  let slug = slugify(base) || "produto";
  for (let i = 2; ; i++) {
    const exists = await db.query.products.findFirst({ where: exceptId ? and(eq(schema.products.slug, slug), ne(schema.products.id, exceptId)) : eq(schema.products.slug, slug) });
    if (!exists) return slug;
    slug = `${slugify(base)}-${i}`;
  }
}

const productSchema = z.object({
  id: uuid.optional(),
  name: z.string().trim().min(2, "Informe o nome.").max(80),
  slug: z.string().trim().max(80).optional(),
  description: z.string().trim().max(600).default(""),
  ingredients: z.string().trim().max(1000).default(""),
  categoryId: uuid,
  type: z.enum(["pizza", "simple", "combo"]),
  prepTimeMinutes: z.string().trim().optional().transform((v) => (v ? Math.max(0, Math.min(600, Math.round(Number(v)) || 0)) : null)),
  imageAlt: z.string().trim().max(160).optional(),
  sortOrder: z.coerce.number().int().min(0).max(10000).default(0),
  tags: z.string().trim().max(300).default(""),
});

/** Cria ou atualiza produto (dados, preços por tamanho, grupos de adicionais, combo e imagem). */
export async function saveProductAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("catalog");
  const parsed = productSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Verifique os campos destacados.", fields: fieldErrors(parsed.error) };
  const d = parsed.data;

  const cat = await db.query.categories.findFirst({ where: eq(schema.categories.id, d.categoryId) });
  if (!cat) return { error: "Categoria inválida.", fields: { categoryId: "Categoria inválida." } };

  // Preços
  let basePriceCents: number | null = null;
  const sizePrices: { sizeId: string; priceCents: number }[] = [];
  if (d.type === "pizza") {
    const sizes = await db.select().from(schema.sizes);
    for (const s of sizes) {
      const raw = String(fd.get(`price_${s.id}`) ?? "").trim();
      if (!raw) continue;
      const c = parseMoney(raw);
      if (c === null || c < 0 || c > 10_000_00) return { error: `Preço inválido para ${s.name}.`, fields: { [`price_${s.id}`]: "Valor inválido." } };
      sizePrices.push({ sizeId: s.id, priceCents: c });
    }
    if (!sizePrices.length) return { error: "Informe o preço de pelo menos um tamanho." };
  } else {
    const r = money("Preço").safeParse(String(fd.get("basePrice") ?? ""));
    if (!r.success) return { error: "Informe um preço válido.", fields: { basePrice: "Preço inválido." } };
    basePriceCents = r.data;
  }

  // Combo
  let comboConfig: schema.ComboConfig | null = null;
  if (d.type === "combo") {
    const slots: schema.ComboSlot[] = [];
    for (let i = 0; i < 6; i++) {
      const label = String(fd.get(`slot_label_${i}`) ?? "").trim();
      const sizeId = String(fd.get(`slot_size_${i}`) ?? "");
      if (!label || !uuid.safeParse(sizeId).success) continue;
      const categoryIds = fd.getAll(`slot_cats_${i}`).map(String).filter((v) => uuid.safeParse(v).success);
      const maxFlavors = Math.max(1, Math.min(4, Number(fd.get(`slot_max_${i}`)) || 1));
      slots.push({ label: label.slice(0, 60), sizeId, categoryIds, maxFlavors });
    }
    const includes = String(fd.get("includes") ?? "")
      .split(/[\n,]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);
    comboConfig = { slots, includes };
  }

  // Imagem (opcional)
  let imageUrl: string | undefined;
  const file = fd.get("image");
  if (file instanceof File && file.size > 0) {
    try {
      imageUrl = await saveImage(file, "products");
    } catch (e) {
      return { error: e instanceof UploadError ? e.message : "Falha ao enviar a imagem.", fields: { image: e instanceof UploadError ? e.message : "Falha no envio." } };
    }
  }

  const slug = await uniqueSlug(d.slug || d.name, d.id);
  const values = {
    name: d.name,
    slug,
    description: d.description,
    ingredients: d.ingredients.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 30),
    categoryId: d.categoryId,
    type: d.type,
    basePriceCents,
    prepTimeMinutes: d.prepTimeMinutes,
    imageAlt: d.imageAlt || null,
    allowHalf: bool(fd, "allowHalf"),
    active: bool(fd, "active"),
    featured: bool(fd, "featured"),
    isNew: bool(fd, "isNew"),
    tags: d.tags.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean).slice(0, 10),
    comboConfig,
    sortOrder: d.sortOrder,
    updatedAt: new Date(),
    ...(imageUrl ? { imageUrl } : {}),
    ...(bool(fd, "removeImage") && !imageUrl ? { imageUrl: null } : {}),
  };
  const groupIds = fd.getAll("groupIds").map(String).filter((v) => uuid.safeParse(v).success);

  const id = await db.transaction(async (tx) => {
    let pid = d.id;
    if (pid) {
      const r = await tx.update(schema.products).set(values).where(eq(schema.products.id, pid)).returning({ id: schema.products.id });
      if (!r.length) throw new Error("Produto não encontrado.");
    } else {
      const [r] = await tx.insert(schema.products).values(values).returning({ id: schema.products.id });
      pid = r!.id;
    }
    await tx.delete(schema.productPrices).where(eq(schema.productPrices.productId, pid));
    if (sizePrices.length) await tx.insert(schema.productPrices).values(sizePrices.map((p) => ({ ...p, productId: pid! })));
    await tx.delete(schema.productOptionGroups).where(eq(schema.productOptionGroups.productId, pid));
    if (groupIds.length) await tx.insert(schema.productOptionGroups).values(groupIds.map((g) => ({ productId: pid!, groupId: g })));
    return pid;
  });
  await audit(user, d.id ? "product_update" : "product_create", "product", id, { name: d.name });
  revalidateCatalog();
  if (!d.id) redirect(`/admin/produtos/${id}?criado=1`);
  return { ok: true, message: "Produto salvo." };
}

export async function toggleProductAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("catalog");
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return { error: "Produto inválido." };
  const [p] = await db.update(schema.products).set({ active: sql`not ${schema.products.active}`, updatedAt: new Date() }).where(eq(schema.products.id, id.data)).returning();
  if (!p) return { error: "Produto não encontrado." };
  await audit(user, p.active ? "product_enable" : "product_disable", "product", p.id, { name: p.name });
  revalidateCatalog();
  return { ok: true, message: p.active ? `${p.name} ativado.` : `${p.name} desativado.` };
}

export async function deleteProductAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("catalog");
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return { error: "Produto inválido." };
  const [p] = await db.delete(schema.products).where(eq(schema.products.id, id.data)).returning();
  if (!p) return { error: "Produto não encontrado." };
  await audit(user, "product_delete", "product", p.id, { name: p.name });
  revalidateCatalog();
  redirect("/admin/produtos?excluido=1");
}

/** Ajuste rápido de preço direto na listagem. */
export async function quickPriceAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("catalog");
  const id = uuid.safeParse(fd.get("productId"));
  const sizeId = fd.get("sizeId") ? uuid.safeParse(fd.get("sizeId")) : null;
  const cents = parseMoney(String(fd.get("price") ?? ""));
  if (!id.success || cents === null || cents < 0 || cents > 10_000_00 || (sizeId && !sizeId.success)) return { error: "Preço inválido." };
  if (sizeId?.success) {
    await db.insert(schema.productPrices).values({ productId: id.data, sizeId: sizeId.data, priceCents: cents }).onConflictDoUpdate({ target: [schema.productPrices.productId, schema.productPrices.sizeId], set: { priceCents: cents } });
  } else await db.update(schema.products).set({ basePriceCents: cents, updatedAt: new Date() }).where(eq(schema.products.id, id.data));
  await audit(user, "price_update", "product", id.data, { cents, sizeId: sizeId?.success ? sizeId.data : null });
  revalidateCatalog();
  return { ok: true, message: "Preço atualizado." };
}

// ───────── Categorias ─────────

export async function saveCategoryAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("catalog");
  const parsed = z
    .object({ id: uuid.optional(), name: z.string().trim().min(2, "Informe o nome.").max(60), description: z.string().trim().max(200).optional(), kind: z.enum(["pizza", "other"]), sortOrder: z.coerce.number().int().min(0).max(1000).default(0) })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Verifique os campos.", fields: fieldErrors(parsed.error) };
  const d = parsed.data;
  const values = { name: d.name, description: d.description || null, kind: d.kind, sortOrder: d.sortOrder, active: bool(fd, "active") };
  if (d.id) await db.update(schema.categories).set(values).where(eq(schema.categories.id, d.id));
  else {
    let slug = slugify(d.name);
    if (await db.query.categories.findFirst({ where: eq(schema.categories.slug, slug) })) slug = `${slug}-${Date.now().toString(36)}`;
    await db.insert(schema.categories).values({ ...values, slug });
  }
  await audit(user, d.id ? "category_update" : "category_create", "category", d.id, { name: d.name });
  revalidateCatalog();
  return { ok: true, message: "Categoria salva." };
}

export async function deleteCategoryAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("catalog");
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return { error: "Categoria inválida." };
  const used = await db.query.products.findFirst({ where: eq(schema.products.categoryId, id.data) });
  if (used) return { error: "Há produtos nesta categoria. Mova-os ou desative a categoria." };
  await db.delete(schema.categories).where(eq(schema.categories.id, id.data));
  await audit(user, "category_delete", "category", id.data);
  revalidateCatalog();
  return { ok: true, message: "Categoria excluída." };
}

// ───────── Tamanhos ─────────

export async function saveSizeAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("catalog");
  const opt = (v: unknown) => (v === "" || v === null || v === undefined ? null : Number(v));
  const parsed = z
    .object({
      id: uuid.optional(),
      name: z.string().trim().min(1, "Informe o nome.").max(40),
      slices: z.preprocess(opt, z.number().int().min(1).max(64).nullable()),
      diameterCm: z.preprocess(opt, z.number().int().min(10).max(120).nullable()),
      maxFlavors: z.coerce.number().int().min(1, "Mínimo 1.").max(4, "Máximo 4."),
      sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Verifique os campos.", fields: fieldErrors(parsed.error) };
  const { id, ...v } = parsed.data;
  const values = { ...v, active: bool(fd, "active") };
  if (id) await db.update(schema.sizes).set(values).where(eq(schema.sizes.id, id));
  else await db.insert(schema.sizes).values(values);
  await audit(user, id ? "size_update" : "size_create", "size", id, { name: v.name });
  revalidateCatalog();
  return { ok: true, message: "Tamanho salvo." };
}

export async function deleteSizeAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("catalog");
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return { error: "Tamanho inválido." };
  await db.delete(schema.sizes).where(eq(schema.sizes.id, id.data));
  await audit(user, "size_delete", "size", id.data);
  revalidateCatalog();
  return { ok: true, message: "Tamanho excluído (os preços desse tamanho foram removidos)." };
}

// ───────── Grupos de opções (bordas/adicionais) ─────────

export async function saveGroupAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("catalog");
  const parsed = z
    .object({
      id: uuid.optional(),
      name: z.string().trim().min(2, "Informe o nome.").max(60),
      kind: z.enum(["crust", "extra", "other"]),
      minSelect: z.coerce.number().int().min(0).max(20),
      maxSelect: z.coerce.number().int().min(1, "Mínimo 1.").max(20),
      sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
    })
    .refine((v) => v.minSelect <= v.maxSelect, { path: ["minSelect"], message: "Mínimo maior que o máximo." })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Verifique os campos.", fields: fieldErrors(parsed.error) };
  const { id, ...v } = parsed.data;
  const values = { ...v, active: bool(fd, "active") };
  let gid = id;
  if (id) await db.update(schema.optionGroups).set(values).where(eq(schema.optionGroups.id, id));
  else gid = (await db.insert(schema.optionGroups).values(values).returning())[0]!.id;
  if (bool(fd, "applyAllPizzas") && gid) {
    const pizzas = await db.select({ id: schema.products.id }).from(schema.products).where(eq(schema.products.type, "pizza"));
    if (pizzas.length) await db.insert(schema.productOptionGroups).values(pizzas.map((p) => ({ productId: p.id, groupId: gid! }))).onConflictDoNothing();
  }
  await audit(user, id ? "group_update" : "group_create", "option_group", gid, { name: v.name });
  revalidateCatalog();
  return { ok: true, message: "Grupo salvo." };
}

export async function deleteGroupAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("catalog");
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return { error: "Grupo inválido." };
  await db.delete(schema.optionGroups).where(eq(schema.optionGroups.id, id.data));
  await audit(user, "group_delete", "option_group", id.data);
  revalidateCatalog();
  return { ok: true, message: "Grupo excluído." };
}

export async function saveOptionAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("catalog");
  const parsed = z.object({ id: uuid.optional(), groupId: uuid, name: z.string().trim().min(1, "Informe o nome.").max(60), price: money("Preço"), sortOrder: z.coerce.number().int().min(0).max(1000).default(0) }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Verifique os campos.", fields: fieldErrors(parsed.error) };
  const { id, price, ...v } = parsed.data;
  // preço por tamanho (opcional)
  const sizes = await db.select().from(schema.sizes);
  const bySize: Record<string, number> = {};
  for (const s of sizes) {
    const raw = String(fd.get(`size_${s.id}`) ?? "").trim();
    if (!raw) continue;
    const c = parseMoney(raw);
    if (c === null || c < 0) return { error: `Preço inválido para ${s.name}.` };
    bySize[s.id] = c;
  }
  const values = { ...v, priceCents: price, pricesBySize: Object.keys(bySize).length ? bySize : null, active: bool(fd, "active") };
  if (id) await db.update(schema.options).set(values).where(eq(schema.options.id, id));
  else await db.insert(schema.options).values(values);
  await audit(user, id ? "option_update" : "option_create", "option", id, { name: v.name, price });
  revalidateCatalog();
  return { ok: true, message: "Opção salva." };
}

export async function deleteOptionAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("catalog");
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return { error: "Opção inválida." };
  await db.delete(schema.options).where(eq(schema.options.id, id.data));
  await audit(user, "option_delete", "option", id.data);
  revalidateCatalog();
  return { ok: true, message: "Opção excluída." };
}

// ───────── Importar cardápio real ─────────

/** Troca o cardápio de exemplo pelo cardápio real da Vila Fratelli (só administradores). */
export async function importRealMenuAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const user = await requireStaff("settings");
  if (fd.get("confirm") !== "on") return { error: "Marque a caixa confirmando que o cardápio atual será substituído.", fields: { confirm: "Obrigatório." } };
  const { importRealMenu } = await import("@/lib/services/menu-import");
  try {
    const r = await importRealMenu();
    await audit(user, "menu_import", "catalog", null, { products: r.products, categories: r.categories, source: r.source });
    revalidatePath("/", "layout");
    return { ok: true, message: `Cardápio importado: ${r.products} produtos em ${r.categories} categorias.` };
  } catch (e) {
    console.error(e);
    return { error: "Não foi possível importar agora. Nada foi alterado — tente novamente." };
  }
}
