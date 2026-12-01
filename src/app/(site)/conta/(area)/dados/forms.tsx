"use client";
import { useFormAction } from "@/lib/use-form-action";
import { useState } from "react";
import { updateProfileAction, changePasswordAction, deleteAccountAction } from "../../actions";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea, Checkbox } from "@/components/ui/field";
import { Alert } from "@/components/ui/misc";

type U = { name: string; email: string; phone: string; marketingOptIn: boolean; preferences: { notes?: string; favoriteFulfillment?: string; favoritePayment?: string } };

export function ProfileForm({ user }: { user: U }) {
  const [state, action, pending] = useFormAction(updateProfileAction, null);
  const f = state?.fields ?? {};
  return (
    <form onSubmit={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field label="Nome" htmlFor="name" error={f.name} className="sm:col-span-2">
        <Input id="name" name="name" defaultValue={user.name} maxLength={80} />
      </Field>
      <Field label="E-mail" htmlFor="email" hint="Para alterar o e-mail, fale com a pizzaria.">
        <Input id="email" value={user.email} disabled />
      </Field>
      <Field label="Telefone" htmlFor="phone" error={f.phone}>
        <Input id="phone" name="phone" type="tel" defaultValue={user.phone} maxLength={20} />
      </Field>
      <Field label="Prefiro receber por" htmlFor="ff">
        <Select id="ff" name="favoriteFulfillment" defaultValue={user.preferences.favoriteFulfillment ?? ""}>
          <option value="">Sem preferência</option>
          <option value="delivery">Entrega</option>
          <option value="pickup">Retirada</option>
        </Select>
      </Field>
      <Field label="Forma de pagamento preferida" htmlFor="fp">
        <Select id="fp" name="favoritePayment" defaultValue={user.preferences.favoritePayment ?? ""}>
          <option value="">Sem preferência</option>
          <option value="pix">Pix</option>
          <option value="pix_on_delivery">Pix na entrega</option>
          <option value="cash">Dinheiro</option>
          <option value="card_on_delivery">Cartão na entrega</option>
        </Select>
      </Field>
      <Field label="Preferências (alergias, restrições…)" htmlFor="prefNotes" className="sm:col-span-2">
        <Textarea id="prefNotes" name="prefNotes" defaultValue={user.preferences.notes ?? ""} maxLength={300} rows={2} />
      </Field>
      <Checkbox name="marketing" defaultChecked={user.marketingOptIn} label="Aceito receber promoções e novidades" className="sm:col-span-2" />
      {state?.error && <Alert tone="error" className="sm:col-span-2">{state.error}</Alert>}
      {state?.ok && <Alert tone="success" className="sm:col-span-2">{state.message}</Alert>}
      <div className="sm:col-span-2">
        <Button type="submit" loading={pending}>
          Salvar
        </Button>
      </div>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useFormAction(changePasswordAction, null);
  const f = state?.fields ?? {};
  return (
    <form onSubmit={action} className="grid gap-4 sm:grid-cols-3" noValidate>
      <Field label="Senha atual" htmlFor="current" error={f.current}>
        <Input id="current" name="current" type="password" autoComplete="current-password" maxLength={128} />
      </Field>
      <Field label="Nova senha" htmlFor="password" error={f.password}>
        <Input id="password" name="password" type="password" autoComplete="new-password" maxLength={128} />
      </Field>
      <Field label="Confirmar" htmlFor="confirm" error={f.confirm}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" maxLength={128} />
      </Field>
      {state?.error && !Object.keys(f).length && <Alert tone="error" className="sm:col-span-3">{state.error}</Alert>}
      {state?.ok && <Alert tone="success" className="sm:col-span-3">{state.message}</Alert>}
      <div>
        <Button type="submit" variant="secondary" loading={pending}>
          Alterar senha
        </Button>
      </div>
    </form>
  );
}

export function DeleteAccountForm() {
  const [state, action, pending] = useFormAction(deleteAccountAction, null);
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <Button variant="ghost" size="sm" className="text-rosso-700" onClick={() => setOpen(true)}>
        Excluir minha conta
      </Button>
    );
  return (
    <form onSubmit={action} className="space-y-3 rounded-2xl bg-rosso-50 p-4">
      <p className="text-sm font-semibold text-rosso-800">Esta ação não pode ser desfeita. Seus pontos de fidelidade serão perdidos.</p>
      <Field label="Digite sua senha para confirmar" htmlFor="del-pw">
        <Input id="del-pw" name="password" type="password" autoComplete="current-password" required maxLength={128} className="max-w-xs" />
      </Field>
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      <div className="flex gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Cancelar
        </Button>
        <Button type="submit" variant="danger" size="sm" loading={pending}>
          Excluir definitivamente
        </Button>
      </div>
    </form>
  );
}
