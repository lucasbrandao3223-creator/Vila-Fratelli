"use client";
import { useEffect, useId, useRef, useState } from "react";
import { CheckCircle2, Loader2, Search } from "lucide-react";
import { Input } from "@/components/ui/field";
import { cn, normalizeText } from "@/lib/utils";

export type CepAddress = { cep: string; street: string; neighborhood: string; city: string; uf: string };

const digits = (s: string) => s.replace(/\D/g, "").slice(0, 8);
export const maskCep = (s: string) => {
  const d = digits(s);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
};

type ViaCep = { cep: string; logradouro: string; complemento?: string; bairro: string; localidade: string; uf: string; erro?: boolean | string };
const toAddress = (v: ViaCep): CepAddress => ({ cep: maskCep(v.cep), street: v.logradouro ?? "", neighborhood: v.bairro ?? "", city: v.localidade ?? "", uf: v.uf ?? "" });

/**
 * Campo de CEP com busca automática (ViaCEP) e "Não sei meu CEP": busca pelo nome da rua na cidade
 * da pizzaria e o cliente escolhe na lista. Ao achar, avisa o formulário para preencher rua e bairro.
 */
export function CepFinder({
  id,
  value,
  onChange,
  onFound,
  city,
  uf,
  invalid,
}: {
  id?: string;
  value: string;
  onChange: (cep: string) => void;
  onFound: (a: CepAddress) => void;
  /** cidade e UF da pizzaria, para a busca por rua */
  city?: string;
  uf?: string;
  invalid?: boolean;
}) {
  const autoId = useId();
  const inputId = id ?? `cep-${autoId}`;
  const [status, setStatus] = useState<{ tone: "ok" | "error" | "info"; text: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [street, setStreet] = useState("");
  const [results, setResults] = useState<CepAddress[] | null>(null);
  const [searching, setSearching] = useState(false);
  const lastLooked = useRef("");

  // busca assim que o CEP tem 8 dígitos
  useEffect(() => {
    const d = digits(value);
    if (d.length !== 8 || d === lastLooked.current) return;
    lastLooked.current = d;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 6000); // funciona também em celulares antigos
    setLoading(true);
    fetch(`https://viacep.com.br/ws/${d}/json/`, { signal: ctrl.signal })
      .then((r) => r.json() as Promise<ViaCep>)
      .then((v) => {
        if (v.erro) {
          setStatus({ tone: "error", text: "CEP não encontrado. Confira os números ou use “Não sei meu CEP”." });
          return;
        }
        const a = toAddress(v);
        const otherCity = city && normalizeText(a.city) !== normalizeText(city);
        setStatus({
          tone: otherCity ? "info" : "ok",
          text: `${[a.street, a.neighborhood].filter(Boolean).join(" — ") || "CEP geral da cidade"} · ${a.city}/${a.uf}${otherCity ? ` — atenção: a pizzaria fica em ${city}.` : ""}`,
        });
        onFound(a);
      })
      .catch(() => setStatus({ tone: "info", text: "Não foi possível consultar o CEP agora. Preencha o endereço normalmente." }))
      .finally(() => {
        window.clearTimeout(timer);
        setLoading(false);
      });
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const searchStreet = async () => {
    const q = street.trim();
    if (q.length < 3 || !city || !uf) return;
    setSearching(true);
    setResults(null);
    try {
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 8000);
      const r = await fetch(`https://viacep.com.br/ws/${encodeURIComponent(uf)}/${encodeURIComponent(city)}/${encodeURIComponent(q)}/json/`, { signal: ctrl.signal }).finally(() => window.clearTimeout(timer));
      const list = (await r.json()) as ViaCep[] | { erro: true };
      setResults(Array.isArray(list) ? list.slice(0, 12).map(toAddress) : []);
    } catch {
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  const choose = (a: CepAddress) => {
    lastLooked.current = digits(a.cep); // já temos o endereço: não consulta de novo
    onChange(a.cep);
    setStatus({ tone: "ok", text: `${[a.street, a.neighborhood].filter(Boolean).join(" — ")} · ${a.city}/${a.uf}` });
    setSearchOpen(false);
    setResults(null);
    onFound(a);
  };

  return (
    <div>
      <div className="relative">
        <Input
          id={inputId}
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="00000-000"
          value={value}
          onChange={(e) => {
            onChange(maskCep(e.target.value));
            if (digits(e.target.value).length < 8) setStatus(null);
          }}
          maxLength={9}
          aria-invalid={invalid || status?.tone === "error" || undefined}
          aria-describedby={`${inputId}-status`}
        />
        {loading && <Loader2 aria-hidden className="absolute top-1/2 right-3.5 size-4 -translate-y-1/2 animate-spin text-ink-400" />}
      </div>
      <div id={`${inputId}-status`} aria-live="polite" className="mt-1.5 text-sm">
        {status && (
          <p className={cn("flex items-start gap-1.5", status.tone === "ok" ? "text-basil-700" : status.tone === "error" ? "text-rosso-700" : "text-[#7a4f0e]")}>
            {status.tone === "ok" && <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0" />}
            {status.text}
          </p>
        )}
      </div>
      {city && uf && (
        <div className="mt-1">
          <button type="button" onClick={() => setSearchOpen((v) => !v)} className="text-sm font-semibold text-rosso-600 underline-offset-4 hover:underline" aria-expanded={searchOpen}>
            Não sei meu CEP
          </button>
          {searchOpen && (
            <div className="mt-2 rounded-2xl border border-ink-200 bg-cream-50 p-3">
              <label htmlFor={`${inputId}-rua`} className="text-sm font-semibold text-ink-800">
                Nome da rua em {city}
              </label>
              <div className="mt-1.5 flex gap-2">
                <Input
                  id={`${inputId}-rua`}
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      searchStreet();
                    }
                  }}
                  placeholder="Ex.: Avenida Santana"
                  maxLength={80}
                />
                <button type="button" onClick={searchStreet} disabled={street.trim().length < 3 || searching} className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ink-900 px-4 text-sm font-semibold text-cream-50 disabled:opacity-50">
                  {searching ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Search aria-hidden className="size-4" />} Buscar
                </button>
              </div>
              {results && (
                <div className="mt-2" aria-live="polite">
                  {results.length === 0 ? (
                    <p className="text-sm text-ink-600">Nenhuma rua encontrada. Tente só uma parte do nome (ex.: “Santana”), sem “Rua” ou “Avenida”.</p>
                  ) : (
                    <ul className="max-h-64 space-y-1 overflow-auto" aria-label="Ruas encontradas">
                      {results.map((r) => (
                        <li key={`${r.cep}-${r.street}`}>
                          <button type="button" onClick={() => choose(r)} className="w-full rounded-xl bg-paper px-3 py-2 text-left text-sm ring-1 ring-ink-200 hover:ring-rosso-500">
                            <span className="font-semibold text-ink-900">{r.street}</span>
                            <span className="block text-ink-600">
                              {r.neighborhood} · CEP {r.cep}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
