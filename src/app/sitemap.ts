import type { MetadataRoute } from "next";
import { getCatalog } from "@/lib/services/catalog";
import { SITE_URL } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const statics = ["", "/cardapio", "/promocoes", "/sobre", "/avaliacoes", "/contato", "/entrega", "/privacidade", "/termos", "/cookies", "/reembolso", "/acessibilidade"].map((p) => ({
    url: `${SITE_URL}${p}`,
    lastModified: now,
    changeFrequency: (p === "" || p === "/cardapio" || p === "/promocoes" ? "daily" : "monthly") as "daily" | "monthly",
    priority: p === "" ? 1 : p === "/cardapio" ? 0.9 : 0.5,
  }));
  let products: MetadataRoute.Sitemap = [];
  try {
    const catalog = await getCatalog();
    products = catalog.products.map((p) => ({ url: `${SITE_URL}/cardapio/${p.slug}`, lastModified: now, changeFrequency: "weekly", priority: 0.7, images: p.imageUrl ? [`${SITE_URL}${p.imageUrl}`] : undefined }));
  } catch {
    /* banco indisponível: publica ao menos as páginas fixas */
  }
  return [...statics, ...products];
}
