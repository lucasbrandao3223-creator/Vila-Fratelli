"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, MapPin, MessageCircle } from "lucide-react";
import { cn, formatMoney, normalizeText, whatsappLink } from "@/lib/utils";

export type PickerNeighborhood = { id: string; name: string; feeCents: number; eta?: string | null };

/** Abreviações comuns em nomes de bairro: "jd amanda" encontra "Jardim Amanda". */
const ABBR: Record<string, string> = { jd: "jardim", jdm: "jardim", pq: "parque", vl: "vila", res: "residencial", cj: "conjunto", conj: "conjunto", ch: "chacara", chac: "chacara", sta: "santa", sto: "santo" };
export function searchKey(s: string) {
  return normalizeText(s)
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => ABBR[w] ?? w)
    .join(" ");
}
export function matchNeighborhoods<T extends { name: string }>(list: T[], query: string) {
  const q = searchKey(query);
  if (!q) return list;
  const words = q.split(" ");
  return list
    .map((n) => ({ n, key: searchKey(n.name) }))
    .filter(({ key }) => words.every((w) => key.includes(w)))
    .sort((a, b) => Number(!a.key.startsWith(q)) - Number(!b.key.startsWith(q)) || a.n.name.localeCompare(b.n.name))
    .map(({ n }) => n);
}

/**
 * Campo para DIGITAR o bairro (em vez de uma lista enorme): mostra os bairros atendidos
 * com a taxa de entrega e avisa com clareza quando o bairro não é atendido.
 */
export function NeighborhoodPicker({
  id,
  neighborhoods,
  value,
  onChange,
  invalid,
  whatsapp,
  pickupEnabled,
  className,
}: {
  id?: string;
  neighborhoods: PickerNeighborhood[];
  value: string | undefined;
  onChange: (id: string | undefined) => void;
  invalid?: boolean;
  whatsapp?: string;
  pickupEnabled?: boolean;
  className?: string;
}) {
  const autoId = useId();
  const inputId = id ?? `bairro-${autoId}`;
  const listId = `${inputId}-lista`;
  const selected = neighborhoods.find((n) => n.id === value);
  const [text, setText] = useState(selected?.name ?? "");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);

  // seleção vinda de fora (endereço salvo, CEP)
  useEffect(() => {
    if (selected && normalizeText(selected.name) !== normalizeText(text)) setText(selected.name); // eslint-disable-line react-hooks/set-state-in-effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id]);

  const matches = useMemo(() => matchNeighborhoods(neighborhoods, selected && text === selected.name ? "" : text).slice(0, 8), [neighborhoods, text, selected]);
  const typed = text.trim().length >= 3 && !selected;
  const notFound = typed && matches.length === 0;

  const choose = (n: PickerNeighborhood) => {
    onChange(n.id);
    setText(n.name);
    setOpen(false);
  };

  return (
    <div ref={wrap} className={cn("relative", className)}>
      <div className="relative">
        <MapPin aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-400" />
        <input
          id={inputId}
          role="combobox"
          aria-expanded={open && matches.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && matches[active] ? `${listId}-${matches[active]!.id}` : undefined}
          aria-invalid={invalid || notFound || undefined}
          autoComplete="off"
          placeholder="Digite o nome do seu bairro"
          className="field-input pl-10"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setActive(0);
            setOpen(true);
            if (value) onChange(undefined);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            // escreveu o nome completo de um bairro atendido: seleciona sozinho
            window.setTimeout(() => {
              if (wrap.current?.contains(document.activeElement)) return;
              setOpen(false);
              if (!value) {
                const exact = neighborhoods.find((n) => searchKey(n.name) === searchKey(text));
                if (exact) choose(exact);
              }
            }, 120);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setOpen(true);
              setActive((i) => Math.min(i + 1, matches.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((i) => Math.max(i - 1, 0));
            } else if (e.key === "Enter" && open && matches[active]) {
              e.preventDefault();
              choose(matches[active]!);
            } else if (e.key === "Escape") setOpen(false);
          }}
        />
        {selected && <Check aria-hidden className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-basil-600" />}
      </div>

      {open && matches.length > 0 && !(selected && text === selected.name) && (
        <ul id={listId} role="listbox" aria-label="Bairros atendidos" className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-2xl border border-ink-200 bg-paper p-1 shadow-lift">
          {matches.map((n, i) => (
            <li
              key={n.id}
              id={`${listId}-${n.id}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(n)}
              onMouseEnter={() => setActive(i)}
              className={cn("flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm", i === active ? "bg-cream-100" : "")}
            >
              <span className="font-medium text-ink-800">{n.name}</span>
              <span className="shrink-0 font-semibold text-ink-700 tabular-nums">{n.feeCents ? formatMoney(n.feeCents) : "Grátis"}</span>
            </li>
          ))}
        </ul>
      )}

      <div aria-live="polite" className="mt-1.5 text-sm">
        {selected ? (
          <p className="text-basil-700">
            Taxa de entrega: <strong>{selected.feeCents ? formatMoney(selected.feeCents) : "grátis"}</strong>
            {selected.eta ? ` · ${selected.eta}` : ""}
          </p>
        ) : notFound ? (
          <div className="rounded-2xl bg-cream-100 p-3 text-ink-700">
            <p>
              Ainda não encontramos <strong>“{text.trim()}”</strong> entre os bairros atendidos. Confira se o nome está certo
              {pickupEnabled ? " ou escolha retirada no local" : ""}.
            </p>
            {whatsapp && (
              <a href={whatsappLink(whatsapp, `Olá! Vocês entregam no bairro ${text.trim()}?`)} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 font-semibold text-rosso-600 underline-offset-4 hover:underline">
                <MessageCircle className="size-4" /> Perguntar pelo WhatsApp
              </a>
            )}
          </div>
        ) : neighborhoods.length > 0 && !text ? (
          <p className="text-ink-500">Entregamos em {neighborhoods.length} bairros. Comece a digitar para ver a taxa.</p>
        ) : null}
      </div>
    </div>
  );
}
