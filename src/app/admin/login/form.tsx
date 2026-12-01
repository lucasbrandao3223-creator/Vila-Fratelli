"use client";
import { useFormAction } from "@/lib/use-form-action";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { adminLoginAction, adminVerify2faAction, type AdminLoginState } from "../actions/auth";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Alert } from "@/components/ui/misc";

export function AdminLoginForm() {
  const [state, action, pending] = useFormAction<AdminLoginState>(adminLoginAction, null);
  const [code, verify, verifying] = useFormAction<AdminLoginState>(adminVerify2faAction, null);
  // segundo passo: depois da senha certa (e enquanto o código não for aceito)
  const askCode = (state?.needs2fa && !(code && !code.needs2fa && code.error)) || code?.needs2fa;

  if (askCode)
    return (
      <form onSubmit={verify} className="space-y-4">
        <p className="flex items-start gap-2 text-sm text-ink-700">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-basil-600" />
          Abra o aplicativo autenticador no seu celular e digite o código de 6 dígitos da Vila Fratelli.
        </p>
        <Field label="Código de verificação" htmlFor="code" hint="Perdeu o celular? Use um dos códigos de recuperação.">
          <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" autoFocus required maxLength={20} className="text-center text-xl tracking-[0.3em]" />
        </Field>
        {code?.error && <Alert tone="error">{code.error}</Alert>}
        <Button type="submit" className="w-full" size="lg" loading={verifying}>
          Confirmar e entrar
        </Button>
        <button type="button" onClick={() => window.location.reload()} className="block w-full text-center text-sm font-semibold text-ink-500 hover:text-rosso-600">
          Voltar
        </button>
      </form>
    );

  return (
    <form onSubmit={action} className="space-y-4">
      <Field label="E-mail" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="username" required defaultValue={state?.email} key={state?.email ?? ""} maxLength={120} />
      </Field>
      <Field label="Senha" htmlFor="password">
        <Input id="password" name="password" type="password" autoComplete="current-password" required maxLength={128} />
      </Field>
      {(state?.error || (code && !code.needs2fa && code.error)) && <Alert tone="error">{state?.error ?? code?.error}</Alert>}
      <Button type="submit" className="w-full" size="lg" loading={pending}>
        Entrar no painel
      </Button>
      <Link href="/conta/recuperar-senha" className="block text-center text-sm font-semibold text-ink-500 hover:text-rosso-600">
        Esqueci minha senha
      </Link>
    </form>
  );
}
