"use client";
import { useFormAction } from "@/lib/use-form-action";
import { useEffect, useRef, useState } from "react";
import { addAddressAction } from "../../actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { NeighborhoodPicker, matchNeighborhoods, searchKey } from "@/components/site/neighborhood-picker";
import { CepFinder, type CepAddress } from "@/components/site/cep-finder";
import { Alert } from "@/components/ui/misc";

export function AddressForm({ neighborhoods, city, uf }: { neighborhoods: { id: string; name: string; feeCents?: number }[]; city?: string; uf?: string }) {
  const [state, action, pending] = useFormAction(addAddressAction, null);
  const ref = useRef<HTMLFormElement>(null);
  const [hood, setHood] = useState<string | undefined>();
  const [resetKey, setResetKey] = useState(0);
  const [cep, setCep] = useState("");
  const [street, setStreet] = useState("");
  const [cepHood, setCepHood] = useState<string | null>(null);
  const onCepFound = (a: CepAddress) => {
    if (a.street) setStreet(a.street);
    const exact = neighborhoods.find((n) => searchKey(n.name) === searchKey(a.neighborhood));
    const similar = exact ? [exact] : a.neighborhood ? matchNeighborhoods(neighborhoods, a.neighborhood) : [];
    if (similar.length === 1) {
      setHood(similar[0]!.id);
      setResetKey((k) => k + 1); // atualiza o campo de bairro
      setCepHood(null);
    } else setCepHood(a.neighborhood || null);
    window.setTimeout(() => document.getElementById(a.street ? "number" : "street")?.focus(), 50);
  };
  useEffect(() => {
    if (!state?.ok) return;
    ref.current?.reset();
    setHood(undefined); // eslint-disable-line react-hooks/set-state-in-effect
    setCep("");
    setStreet("");
    setCepHood(null);
    setResetKey((k) => k + 1);
  }, [state]);
  const f = state?.fields ?? {};
  if (!neighborhoods.length) return <Alert tone="warning">Ainda não há bairros de entrega cadastrados.</Alert>;
  return (
    <form ref={ref} onSubmit={action} className="space-y-3" noValidate>
      <Field label="Apelido" htmlFor="label">
        <Input id="label" name="label" defaultValue="Casa" maxLength={30} />
      </Field>
      <Field label="CEP" htmlFor="cep" hint="Digite o CEP e preenchemos a rua e o bairro.">
        <CepFinder id="cep" value={cep} onChange={setCep} onFound={onCepFound} city={city} uf={uf} />
        <input type="hidden" name="cep" value={cep} />
      </Field>
      <Field label="Bairro" htmlFor="neighborhoodId" error={f.neighborhoodId} required>
        <input type="hidden" name="neighborhoodId" value={hood ?? ""} />
        <NeighborhoodPicker key={resetKey} id="neighborhoodId" neighborhoods={neighborhoods.map((n) => ({ ...n, feeCents: n.feeCents ?? 0 }))} value={hood} onChange={setHood} invalid={!!f.neighborhoodId} />
        {cepHood && !hood && <p className="mt-1.5 text-sm text-ink-700">Pelo CEP, seu bairro é <strong>{cepHood}</strong>, que não apareceu na lista de entrega. Procure com outro nome.</p>}
      </Field>
      <Field label="Rua" htmlFor="street" error={f.street} required>
        <Input id="street" name="street" maxLength={160} value={street} onChange={(e) => setStreet(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Número" htmlFor="number" error={f.number} required>
          <Input id="number" name="number" maxLength={20} />
        </Field>
      </div>
      <Field label="Complemento" htmlFor="complement">
        <Input id="complement" name="complement" maxLength={80} />
      </Field>
      <Field label="Ponto de referência" htmlFor="reference">
        <Input id="reference" name="reference" maxLength={120} />
      </Field>
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      {state?.ok && <Alert tone="success">{state.message}</Alert>}
      <Button type="submit" className="w-full" loading={pending}>
        Salvar endereço
      </Button>
    </form>
  );
}
