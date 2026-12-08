"use client";
import { useFormAction } from "@/lib/use-form-action";
import Link from "next/link";
import { loginAction, registerAction, forgotPasswordAction, resetPasswordAction } from "./actions";
import { Button } from "@/components/ui/button";
import { Field, Input, Checkbox, Honeypot } from "@/components/ui/field";
import { Alert } from "@/components/ui/misc";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useFormAction(loginAction, null);
  return (
    <form onSubmit={action} className="space-y-4" noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      <Field label="E-mail" htmlFor="email" error={state?.fields?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required maxLength={120} aria-invalid={!!state?.fields?.email} defaultValue={state?.values?.email} key={`e-${state?.values?.email ?? ""}`} />
      </Field>
      <Field label="Senha" htmlFor="password" error={state?.fields?.password}>
        <Input id="password" name="password" type="password" autoComplete="current-password" required maxLength={128} />
      </Field>
      <div className="text-right text-sm">
        <Link href="/conta/recuperar-senha" className="font-semibold text-rosso-600 hover:underline">
          Esqueci minha senha
        </Link>
      </div>
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      <Button type="submit" className="w-full" size="lg" loading={pending}>
        Entrar
      </Button>
    </form>
  );
}

export function RegisterForm({ next }: { next?: string }) {
  const [state, action, pending] = useFormAction(registerAction, null);
  const f = state?.fields ?? {};
  return (
    <form onSubmit={action} className="relative space-y-4" noValidate>
      <Honeypot />
      {next && <input type="hidden" name="next" value={next} />}
      <Field label="Nome completo" htmlFor="name" error={f.name} required>
        <Input id="name" name="name" autoComplete="name" required maxLength={80} aria-invalid={!!f.name} defaultValue={state?.values?.name} key={`n-${state?.values?.name ?? ""}`} />
      </Field>
      <Field label="E-mail" htmlFor="email" error={f.email} required>
        <Input id="email" name="email" type="email" autoComplete="email" required maxLength={120} aria-invalid={!!f.email} defaultValue={state?.values?.email} key={`e-${state?.values?.email ?? ""}`} />
      </Field>
      <Field label="Telefone / WhatsApp" htmlFor="phone" error={f.phone} required>
        <Input id="phone" name="phone" type="tel" autoComplete="tel-national" placeholder="(00) 00000-0000" required maxLength={20} aria-invalid={!!f.phone} defaultValue={state?.values?.phone} key={`p-${state?.values?.phone ?? ""}`} />
      </Field>
      <Field label="Senha" htmlFor="password" error={f.password} hint="Mínimo de 8 caracteres, com letras e números." required>
        <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} aria-invalid={!!f.password} />
      </Field>
      <Checkbox name="terms" label={<>Li e aceito os <Link href="/termos" className="text-rosso-600 underline">Termos de uso</Link> e a <Link href="/privacidade" className="text-rosso-600 underline">Política de privacidade</Link>.</>} />
      {f.terms && <p className="text-sm text-rosso-600">{f.terms}</p>}
      <Checkbox name="marketing" label="Quero receber promoções e novidades." description="Opcional. Você pode cancelar quando quiser." />
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      <Button type="submit" className="w-full" size="lg" loading={pending}>
        Criar conta
      </Button>
    </form>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useFormAction(forgotPasswordAction, null);
  if (state?.ok) return <Alert tone="success">{state.message}</Alert>;
  return (
    <form onSubmit={action} className="space-y-4" noValidate>
      <Field label="E-mail da conta" htmlFor="email" error={state?.fields?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required maxLength={120} />
      </Field>
      {state?.error && !state.fields && <Alert tone="error">{state.error}</Alert>}
      <Button type="submit" className="w-full" size="lg" loading={pending}>
        Enviar link de redefinição
      </Button>
    </form>
  );
}

export function ResetForm({ token, loginHref = "/conta/entrar" }: { token: string; loginHref?: string }) {
  const [state, action, pending] = useFormAction(resetPasswordAction, null);
  if (state?.ok)
    return (
      <div className="space-y-4">
        <Alert tone="success">{state.message}</Alert>
        <Link href={loginHref} className="font-semibold text-rosso-600 hover:underline">
          Ir para o login →
        </Link>
      </div>
    );
  return (
    <form onSubmit={action} className="space-y-4" noValidate>
      <input type="hidden" name="token" value={token} />
      <Field label="Nova senha" htmlFor="password" error={state?.fields?.password} hint="Mínimo de 8 caracteres, com letras e números.">
        <Input id="password" name="password" type="password" autoComplete="new-password" required maxLength={128} />
      </Field>
      <Field label="Confirme a nova senha" htmlFor="confirm" error={state?.fields?.confirm}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required maxLength={128} />
      </Field>
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      <Button type="submit" className="w-full" size="lg" loading={pending}>
        Salvar nova senha
      </Button>
    </form>
  );
}
