import Image from "next/image";
import Link from "next/link";
import { Clock, Leaf } from "lucide-react";
import type { MenuProduct } from "@/lib/services/catalog";
import { Badge, Price } from "@/components/ui/misc";
import { QuickAdd } from "./quick-add";
import { PizzaPlaceholder } from "./pizza-placeholder";
import { cn } from "@/lib/utils";

export function ProductCard({ p, priority, className, showCategory }: { p: MenuProduct; priority?: boolean; className?: string; showCategory?: boolean }) {
  const href = `/cardapio/${p.slug}`;
  const onSale = !!p.price && p.price.price < p.price.original;
  return (
    <article className={cn("group relative flex flex-col overflow-hidden rounded-3xl border border-ink-200/60 bg-paper shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-lift", className)}>
      <Link href={href} className="relative block aspect-[4/3] overflow-hidden bg-cream-200" tabIndex={-1} aria-hidden>
        {p.imageUrl ? (
          <Image src={p.imageUrl} alt={p.imageAlt || p.name} fill sizes="(min-width:1024px) 300px, (min-width:640px) 45vw, 92vw" priority={priority} className="object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
        ) : (
          <PizzaPlaceholder name={p.name} sweet={p.categorySlug.includes("doce")} category={p.type === "pizza" ? "pizza" : p.categorySlug} />
        )}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {onSale && <Badge tone="red" className="bg-rosso-500 text-white ring-0">Promoção</Badge>}
          {p.isNew && <Badge tone="dark">Novidade</Badge>}
        </div>
      </Link>
      <div className="flex flex-1 flex-col p-5">
        {showCategory && <p className="mb-1 text-xs font-semibold tracking-wide text-ink-500 uppercase">{p.categoryName}</p>}
        <h3 className="text-xl leading-tight font-semibold text-ink-900">
          <Link href={href} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
            {p.name}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-600">{p.description}</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
          {p.tags.includes("vegetariana") && (
            <span className="inline-flex items-center gap-1 text-basil-600">
              <Leaf className="size-3.5" /> Vegetariana
            </span>
          )}
          {p.prepTimeMinutes ? (
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" /> ~{p.prepTimeMinutes} min de preparo
            </span>
          ) : null}
        </div>
        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          {p.price && (
            <div className="flex flex-col">
              {p.price.hasSizes && <span className="text-[0.7rem] font-semibold tracking-wide text-ink-500 uppercase">a partir de</span>}
              <Price cents={p.price.price} original={p.price.original} size="md" className="text-lg" />
            </div>
          )}
          <div className="relative z-10">
            <QuickAdd product={{ id: p.id, slug: p.slug, name: p.name, type: p.type, imageUrl: p.imageUrl, priceCents: p.price?.price ?? 0, needsChoice: p.needsChoice }} />
          </div>
        </div>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-3xl border border-ink-200/60 bg-paper">
      <div className="skeleton aspect-[4/3] rounded-none" />
      <div className="space-y-3 p-5">
        <div className="skeleton h-6 w-2/3" />
        <div className="skeleton h-4 w-full" />
        <div className="skeleton h-4 w-4/5" />
        <div className="flex justify-between pt-3">
          <div className="skeleton h-7 w-24" />
          <div className="skeleton h-10 w-28 rounded-full" />
        </div>
      </div>
    </div>
  );
}
