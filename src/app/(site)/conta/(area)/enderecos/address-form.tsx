"use client";
import { useFormAction } from "@/lib/use-form-action";
import { useEffect, useRef, useState } from "react";
import { addAddressAction } from "../../actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { NeighborhoodPicker } from "@/components/site/neighborhood-picker";
import { Alert } from "@/components/ui/misc";

export function AddressForm({ neighborhoods }: { neighborhoods: { id: string; name: string; feeCents?: number }[] }) {
  const [state, action, pending] = useFormAction(addAddressAction, null);
  const ref = useRef<HTMLFormElement>(null);
  const [hood, setHood] = useState<string | undefined>();
  const [resetKey, setResetKey] = useState(0);
  useEffect(() => {
    if (!state?.ok) return;
    ref.current?.reset();
    setHood(undefined); // eslint-disable-line react-hooks/set-state-in-effect
    setResetKey((k) => k + 1);
  }, [state]);
  const f = state?.fields ?? {};
  if (!neighborhoods.length) return <Alert tone="warning">Ainda não há bairros de entrega cadastrados.</Alert>;
  return (
    <form ref={ref} onSubmit={action} className="space-y-3" noValidate>
      <Field label="Apelido" htmlFor="label">
        <Input id="label" name="label" defaultValue="Casa" maxLength={30} />
      </Field>
      <Field label="Bairro" htmlFor="neighborhoodId" error={f.neighborhoodId} required>
        <input type="hidden" name="neighborhoodId" value={hood ?? ""} />
        <NeighborhoodPicker key={resetKey} id="neighborhoodId" neighborhoods={neighborhoods.map((n) => ({ ...n, feeCents: n.feeCents ?? 0 }))} value={hood} onChange={setHood} invalid={!!f.neighborhoodId} />
      </Field>
      <Field label="Rua" htmlFor="street" error={f.street} required>
        <Input id="street" name="street" maxLength={160} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Número" htmlFor="number" error={f.number} required>
          <Input id="number" name="number" maxLength={20} />
        </Field>
        <Field label="CEP" htmlFor="cep">
          <Input id="cep" name="cep" inputMode="numeric" maxLength={9} />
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
