"use client";
import { useState } from "react";
import { formatMoney } from "@/lib/utils";

/**
 * Faturamento diário (série única: sem legenda; o título do painel nomeia a série).
 * Barras finas com topo arredondado (4px), 2px de espaço entre barras, grade recessiva,
 * tooltip ao passar o mouse/tocar (alvo = coluna inteira) e tabela equivalente para leitores de tela.
 */
export function RevenueChart({ data }: { data: { day: string; revenue: number; count: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720;
  const H = 220;
  const PL = 64;
  const PB = 26;
  const PT = 10;
  const max = Math.max(1, ...data.map((d) => d.revenue));
  const raw = max / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const top = Math.ceil(raw / mag) * mag * 4;
  const plotW = W - PL - 8;
  const plotH = H - PB - PT;
  const slot = plotW / Math.max(1, data.length);
  const bw = Math.max(3, Math.min(28, slot - 2));
  const y = (v: number) => PT + plotH - (v / top) * plotH;
  const label = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
  const every = Math.ceil(data.length / 10);
  const h = hover !== null ? data[hover] : null;

  const barPath = (x: number, hgt: number) => {
    const r = Math.min(4, hgt, bw / 2);
    const base = PT + plotH;
    return `M${x},${base} V${base - hgt + r} Q${x},${base - hgt} ${x + r},${base - hgt} H${x + bw - r} Q${x + bw},${base - hgt} ${x + bw},${base - hgt + r} V${base} Z`;
  };

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Faturamento por dia no período">
        {[0, 1, 2, 3, 4].map((i) => {
          const v = (top / 4) * i;
          return (
            <g key={i}>
              <line x1={PL} x2={W - 8} y1={y(v)} y2={y(v)} stroke="var(--color-ink-200)" strokeWidth={i === 0 ? 1 : 0.6} strokeDasharray={i === 0 ? undefined : "3 4"} />
              <text x={PL - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--color-ink-500)">
                {formatMoney(v).replace(",00", "")}
              </text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const x = PL + i * slot + (slot - bw) / 2;
          const hgt = Math.max(0, PT + plotH - y(d.revenue));
          return (
            <g key={d.day} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onTouchStart={() => setHover(i)}>
              <rect x={PL + i * slot} y={PT} width={slot} height={plotH} fill="transparent" />
              {hgt > 0 && <path d={barPath(x, hgt)} fill="var(--color-rosso-500)" opacity={hover === null || hover === i ? 1 : 0.45} />}
              {i % every === 0 && (
                <text x={PL + i * slot + slot / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--color-ink-500)">
                  {label(d.day)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {h && hover !== null && (
        <div
          className="pointer-events-none absolute top-0 w-36 rounded-xl border border-ink-200 bg-paper px-3 py-2 text-xs shadow-lift"
          style={{ left: `clamp(0px, calc(${((PL + hover * slot + slot / 2) / W) * 100}% - 4.5rem), calc(100% - 9rem))` }}
        >
          <p className="font-semibold text-ink-900">{label(h.day)}</p>
          <p className="text-ink-700 tabular-nums">{formatMoney(h.revenue)}</p>
          <p className="text-ink-500">
            {h.count} pedido{h.count === 1 ? "" : "s"}
          </p>
        </div>
      )}
      <table className="sr-only">
        <caption>Faturamento por dia</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.day}>
              <th>{label(d.day)}</th>
              <td>{formatMoney(d.revenue)}</td>
              <td>{d.count} pedidos</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
