"use client";
import { useState, useTransition } from "react";
import { ShieldCheck, ShieldOff } from "lucide-react";
import { useFormAction } from "@/lib/use-form-action";
import { confirm2faAction, disable2faAction, start2faAction, type TwoFactorState } from "@/app/admin/actions/auth";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Alert } from "@/components/ui/misc";
import { CopyButton } from "@/components/site/copy-button";

export function TwoFactorSetup({ enabled }: { enabled: boolean }) {
  const [setup, setSetup] = useState<TwoFactorState>(null);
  const [starting, start] = useTransition();
  const [confirmed, confirm, confirming] = useFormAction<TwoFactorState>(confirm2faAction, null);
  const [disabled, disable, disabling] = useFormAction<TwoFactorState>(disable2faAction, null);

  if (confirmed?.recovery)
    return (
      <div className="space-y-4">
        <Alert tone="success">Pronto! A partir de agora o painel pede o código do aplicativo depois da senha.</Alert>
        <div className="rounded-2xl border border-ink-200 bg-cream-50 p-4">
          <p className="font-semibold text-ink-900">Guarde seus códigos de recuperação</p>
          <p className="mt-1 text-sm text-ink-600">Se perder o celular, cada código abaixo entra uma vez no lugar do código do aplicativo. Eles não aparecem de novo — anote ou tire um print e guarde em lugar seguro.</p>
          <ul className="mt-3 grid grid-cols-2 gap-2 font-mono text-sm sm:grid-cols-4">
            {confirmed.recovery.map((c) => (
              <li key={c} className="rounded-lg bg-paper px-2 py-1 text-center ring-1 ring-ink-200">
                {c}
              </li>
            ))}
          </ul>
          <div className="mt-3">
            <CopyButton text={confirmed.recovery.join("\n")} label="Copiar códigos" />
          </div>
        </div>
      </div>
    );

  if (enabled && !disabled?.ok)
    return (
      <div className="space-y-4">
        <p className="flex items-center gap-2 font-semibold text-basil-700">
          <ShieldCheck className="size-5" /> Ativa nesta conta
        </p>
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold text-ink-600">Desativar</summary>
          <form onSubmit={disable} className="mt-3 flex flex-wrap items-end gap-3">
            <Field label="Código do aplicativo" htmlFor="off-code">
              <Input id="off-code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={20} className="w-40" />
            </Field>
            <Button type="submit" variant="secondary" loading={disabling} icon={<ShieldOff className="size-4" />}>
              Desativar
            </Button>
          </form>
          {disabled?.error && <Alert tone="error" className="mt-3">{disabled.error}</Alert>}
        </details>
      </div>
    );

  if (!setup?.qr)
    return (
      <div className="space-y-3">
        {disabled?.ok && <Alert tone="success">{disabled.message}</Alert>}
        <p className="text-sm text-ink-700">
          Além da senha, o painel vai pedir um código de 6 dígitos que muda a cada 30 segundos no aplicativo do seu celular (Google Authenticator, Microsoft Authenticator ou similar). Assim, mesmo que alguém descubra sua senha, não entra.
        </p>
        <Button onClick={() => start(async () => setSetup(await start2faAction()))} loading={starting} icon={<ShieldCheck className="size-4" />}>
          Ativar verificação em duas etapas
        </Button>
        {setup?.error && <Alert tone="error">{setup.error}</Alert>}
      </div>
    );

  return (
    <div className="grid gap-6 md:grid-cols-[auto_1fr]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={setup.qr} alt="QR Code para o aplicativo autenticador" width={220} height={220} className="rounded-2xl border border-ink-200 bg-white p-2" />
      <div className="space-y-4 text-sm">
        <ol className="list-decimal space-y-1 pl-5 text-ink-700">
          <li>Instale o Google Authenticator (ou outro autenticador) no celular.</li>
          <li>No aplicativo, toque em “+” e leia este QR Code.</li>
          <li>Digite abaixo o código de 6 dígitos que aparecer.</li>
        </ol>
        <p className="text-ink-600">
          Não consegue ler o QR? Digite esta chave no aplicativo: <code className="rounded bg-cream-100 px-1.5 py-0.5 font-mono break-all">{setup.secret}</code>
        </p>
        <form onSubmit={confirm} className="flex flex-wrap items-end gap-3">
          <Field label="Código do aplicativo" htmlFor="code">
            <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="w-40 text-center tracking-[0.3em]" />
          </Field>
          <Button type="submit" loading={confirming}>
            Confirmar e ativar
          </Button>
        </form>
        {confirmed?.error && <Alert tone="error">{confirmed.error}</Alert>}
      </div>
    </div>
  );
}
