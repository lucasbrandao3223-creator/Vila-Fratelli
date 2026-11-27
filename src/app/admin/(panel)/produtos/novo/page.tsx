import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { requireStaff } from "@/lib/auth/session";
import { AdminHeader } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/product-form";
import { productFormOptions } from "../_data";

export const metadata = { title: "Novo produto" };

export default async function NewProduct({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  await requireStaff("catalog");
  const [opts, sp] = await Promise.all([productFormOptions(), searchParams]);
  const type = sp.tipo === "simple" || sp.tipo === "combo" ? sp.tipo : "pizza";
  return (
    <div>
      <Link href="/admin/produtos" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-ink-600 hover:text-rosso-600">
        <ChevronLeft className="size-4" /> Produtos
      </Link>
      <AdminHeader title="Novo produto" />
      <ProductForm
        {...opts}
        product={{
          name: "",
          slug: "",
          description: "",
          ingredients: [],
          categoryId: opts.categories.find((c) => (type === "pizza" ? c.kind === "pizza" : c.kind === "other"))?.id ?? opts.categories[0]?.id ?? "",
          type,
          basePriceCents: null,
          prices: {},
          prepTimeMinutes: null,
          imageUrl: null,
          imageAlt: null,
          allowHalf: true,
          active: true,
          featured: false,
          isNew: true,
          tags: [],
          sortOrder: 0,
          groupIds: type === "pizza" ? opts.groups.map((g) => g.id) : [],
          combo: null,
        }}
      />
    </div>
  );
}
