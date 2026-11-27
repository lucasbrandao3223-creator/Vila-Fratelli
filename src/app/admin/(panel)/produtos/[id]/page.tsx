import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { ChevronLeft, ExternalLink } from "lucide-react";
import { requireStaff } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { AdminHeader } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/product-form";
import { ActionForm } from "@/components/admin/action-form";
import { ConfirmButton } from "@/components/ui/confirm";
import { deleteProductAction } from "../../../actions/catalog";
import { productFormOptions } from "../_data";
import { uuid } from "@/lib/validation/schemas";
import { Alert } from "@/components/ui/misc";

export const metadata = { title: "Editar produto" };

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ criado?: string }> }) {
  await requireStaff("catalog");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!uuid.safeParse(id).success) notFound();
  const [p, opts, prices, links] = await Promise.all([
    db.query.products.findFirst({ where: eq(schema.products.id, id) }),
    productFormOptions(),
    db.select().from(schema.productPrices).where(eq(schema.productPrices.productId, id)),
    db.select().from(schema.productOptionGroups).where(eq(schema.productOptionGroups.productId, id)),
  ]);
  if (!p) notFound();
  return (
    <div>
      <Link href="/admin/produtos" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-ink-600 hover:text-rosso-600">
        <ChevronLeft className="size-4" /> Produtos
      </Link>
      <AdminHeader
        title={p.name}
        actions={
          <>
            {p.active && (
              <Link href={`/cardapio/${p.slug}`} target="_blank" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-ink-200 px-4 text-sm font-semibold">
                <ExternalLink className="size-4" /> Ver no site
              </Link>
            )}
            <ActionForm action={deleteProductAction} hideSubmit className="space-y-0">
              <input type="hidden" name="id" value={p.id} />
              <ConfirmButton submit title="Excluir produto?" description="O produto sai do cardápio definitivamente. Pedidos antigos continuam registrados. Para apenas ocultar, desative-o." confirmLabel="Excluir">
                Excluir
              </ConfirmButton>
            </ActionForm>
          </>
        }
      />
      {sp.criado && <Alert tone="success" className="mb-5">Produto cadastrado com sucesso.</Alert>}
      <ProductForm
        {...opts}
        product={{
          id: p.id,
          name: p.name,
          slug: p.slug,
          description: p.description,
          ingredients: p.ingredients,
          categoryId: p.categoryId,
          type: p.type,
          basePriceCents: p.basePriceCents,
          prices: Object.fromEntries(prices.map((x) => [x.sizeId, x.priceCents])),
          prepTimeMinutes: p.prepTimeMinutes,
          imageUrl: p.imageUrl,
          imageAlt: p.imageAlt,
          allowHalf: p.allowHalf,
          active: p.active,
          featured: p.featured,
          isNew: p.isNew,
          tags: p.tags,
          sortOrder: p.sortOrder,
          groupIds: links.map((l) => l.groupId),
          combo: p.comboConfig,
        }}
      />
    </div>
  );
}
