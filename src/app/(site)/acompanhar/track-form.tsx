"use client";
import { useFormAction } from "@/lib/use-form-action";
import { trackOrderAction } from "../pedido/actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Alert } from "@/components/ui/misc";

export function TrackForm() {
  const [state, action, pending] = useFormAction(trackOrderAction, null);
  return (
    <form onSubmit={action} className="mt-8 space-y-4 rounded-3xl border border-ink-200/70 bg-paper p-6 shadow-soft">
      <Field label="Número do pedido" htmlFor="number" required>
        <Input id="number" name="number" inputMode="numeric" placeholder="Ex.: 1001" required maxLength={10} />
      </Field>
      <Field label="Telefone" htmlFor="phone" required>
        <Input id="phone" name="phone" type="tel" inputMode="tel" placeholder="(00) 00000-0000" required maxLength={20} />
      </Field>
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      <Button type="submit" className="w-full" loading={pending}>
        Consultar
      </Button>
    </form>
  );
}
