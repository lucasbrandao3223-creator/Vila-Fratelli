"use client";
import { useFormAction } from "@/lib/use-form-action";
import Link from "next/link";
import { adminLoginAction } from "../actions/auth";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Alert } from "@/components/ui/misc";

export function AdminLoginForm() {
  const [state, action, pending] = useFormAction(adminLoginAction, null);
  return (
    <form onSubmit={action} className="space-y-4">
      <Field label="E-mail" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="username" required defaultValue={state?.email} key={state?.email ?? ""} maxLength={120} />
      </Field>
      <Field label="Senha" htmlFor="password">
        <Input id="password" name="password" type="password" autoComplete="current-password" required maxLength={128} />
      </Field>
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      <Button type="submit" className="w-full" size="lg" loading={pending}>
        Entrar no painel
      </Button>
      <Link href="/conta/recuperar-senha" className="block text-center text-sm font-semibold text-ink-500 hover:text-rosso-600">
        Esqueci minha senha
      </Link>
    </form>
  );
}
