"use client";
import { MessageCircle } from "lucide-react";
import { useFormAction } from "@/lib/use-form-action";
import { customerResetLinkAction, type ResetLinkState } from "@/app/admin/actions/admin-misc";
import { Button, buttonClass } from "@/components/ui/button";
import { CopyButton } from "@/components/site/copy-button";
import { whatsappLink } from "@/lib/utils";

/** Gera um link de nova senha (1 h) para a equipe enviar ao cliente pelo WhatsApp. */
export function ResetLinkButton({ userId, phone, firstName }: { userId: string; phone: string; firstName: string }) {
  const [state, action, pending] = useFormAction<ResetLinkState>(customerResetLinkAction, null);
  return (
    <form onSubmit={action} className="space-y-3">
      <input type="hidden" name="id" value={userId} />
      <p className="text-sm text-ink-600">Se o cliente esqueceu a senha, gere um link para ele criar uma nova. O link vale por 1 hora e só pode ser usado uma vez.</p>
      <Button type="submit" variant="secondary" size="sm" loading={pending}>
        Gerar link de nova senha
      </Button>
      {state?.error && <p className="text-sm text-rosso-700" role="alert">{state.error}</p>}
      {state?.link && (
        <div className="space-y-2 rounded-2xl bg-cream-50 p-3" role="status">
          <p className="break-all text-xs text-ink-700">{state.link}</p>
          <div className="flex flex-wrap gap-2">
            <CopyButton text={state.link} label="Copiar link" />
            {phone && (
            <a href={whatsappLink(phone, `Olá, ${firstName}! Para criar uma nova senha na Vila Fratelli, use este link (vale por 1 hora): ${state.link}`)} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "sm")}>
              <MessageCircle className="size-4" /> Enviar pelo WhatsApp
            </a>
            )}
          </div>
        </div>
      )}
    </form>
  );
}
