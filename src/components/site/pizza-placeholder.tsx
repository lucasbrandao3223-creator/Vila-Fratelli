/** Ilustração para produtos ainda sem foto (evita imagens falsas). */
export function PizzaPlaceholder({ name, sweet }: { name: string; sweet?: boolean }) {
  return (
    <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_30%_20%,var(--color-cream-100),var(--color-cream-300))]">
      <svg viewBox="0 0 120 120" className="w-[46%] text-rosso-500/80 drop-shadow-sm" aria-hidden>
        <circle cx="60" cy="60" r="52" fill={sweet ? "#7a4a2e" : "#e9c48a"} />
        <circle cx="60" cy="60" r="44" fill={sweet ? "#5a3320" : "#d9a35a"} />
        {(sweet ? [[45, 45], [72, 50], [55, 74], [80, 76], [38, 68]] : [[42, 44], [74, 46], [58, 66], [82, 74], [38, 76], [64, 88]]).map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={sweet ? 5 : 7} fill={sweet ? "#d9534f" : "currentColor"} opacity={0.9} />
        ))}
        <path d="M60 60 L60 8 A52 52 0 0 1 105 34 Z" fill="var(--color-cream-100)" opacity=".55" />
      </svg>
      <span className="absolute bottom-3 rounded-full bg-paper/85 px-3 py-1 text-[0.7rem] font-semibold tracking-wide text-ink-500">Foto em breve · {name}</span>
    </div>
  );
}
