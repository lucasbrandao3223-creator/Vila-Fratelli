import { ProductCardSkeleton } from "@/components/site/product-card";

export default function Loading() {
  return (
    <div className="container-page pt-12 pb-10" aria-busy="true" aria-label="Carregando cardápio">
      <div className="skeleton h-4 w-32" />
      <div className="skeleton mt-4 h-12 w-2/3 max-w-lg" />
      <div className="skeleton mt-8 h-12 w-full rounded-full" />
      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
