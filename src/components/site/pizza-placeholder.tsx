import { Beef, Beer, CakeSlice, Candy, Citrus, CupSoda, Croissant, Drumstick, IceCreamBowl, Martini, Salad, Sandwich, Soup, UtensilsCrossed, Wine, type LucideIcon } from "lucide-react";

/** Ícone por categoria para produtos ainda sem foto (melhor do que uma foto que não é do produto). */
const BY_CATEGORY: [RegExp, LucideIcon][] = [
  [/cerveja/, Beer],
  [/vinho/, Wine],
  [/drink|caipi|dose|licor/, Martini],
  [/suco|soda/, Citrus],
  [/refrigerante|agua|bebida/, CupSoda],
  [/lanche/, Sandwich],
  [/salada/, Salad],
  [/caldo|canja|sopa/, Soup],
  [/porc/, Drumstick],
  [/entrada/, Croissant],
  [/sobremesa/, IceCreamBowl],
  [/doces-e|chocolate/, Candy],
  [/a-la-carte|prato/, Beef],
];

/** Ilustração para produtos ainda sem foto (evita imagens falsas). */
export function PizzaPlaceholder({ name, sweet, category = "" }: { name: string; sweet?: boolean; category?: string }) {
  const Icon = BY_CATEGORY.find(([re]) => re.test(category))?.[1];
  if (Icon || (category && !/pizza/.test(category))) {
    const I = Icon ?? (/doce/.test(category) ? CakeSlice : UtensilsCrossed);
    return (
      <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_30%_20%,var(--color-cream-50),var(--color-cream-200))]" title={name || undefined}>
        <div aria-hidden className="absolute inset-0 opacity-[0.07] [background-image:radial-gradient(var(--color-rosso-500)_1.2px,transparent_1.2px)] [background-size:14px_14px]" />
        <span className="relative grid size-[38%] max-h-28 max-w-28 min-h-12 min-w-12 place-items-center rounded-full bg-paper text-rosso-500 shadow-soft ring-4 ring-rosso-500/10">
          <I className="size-1/2" strokeWidth={1.6} aria-hidden />
        </span>
      </div>
    );
  }
  return (
    <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_30%_20%,var(--color-cream-100),var(--color-cream-300))]" title={name || undefined}>
      <svg viewBox="0 0 120 120" className="w-[46%] text-rosso-500/80 drop-shadow-sm" aria-hidden>
        <circle cx="60" cy="60" r="52" fill={sweet ? "#7a4a2e" : "#e9c48a"} />
        <circle cx="60" cy="60" r="44" fill={sweet ? "#5a3320" : "#d9a35a"} />
        {(sweet ? [[45, 45], [72, 50], [55, 74], [80, 76], [38, 68]] : [[42, 44], [74, 46], [58, 66], [82, 74], [38, 76], [64, 88]]).map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={sweet ? 5 : 7} fill={sweet ? "#d9534f" : "currentColor"} opacity={0.9} />
        ))}
        <path d="M60 60 L60 8 A52 52 0 0 1 105 34 Z" fill="var(--color-cream-100)" opacity=".55" />
      </svg>
    </div>
  );
}
