import type { Metadata } from "next";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { AuthShell } from "../auth-shell";
import { ForgotForm } from "../auth-forms";
import { emailConfigured } from "@/lib/services/email";
import { getSettings } from "@/lib/services/settings";
import { buttonClass } from "@/components/ui/button";
import { whatsappLink } from "@/lib/utils";
import { siteWhatsapp } from "@/lib/settings-schema";

export const metadata: Metadata = { title: "Recuperar senha", robots: { index: false } };

export default async function ForgotPage() {
  const back = (
    <Link href="/conta/entrar" className="font-semibold text-rosso-600 hover:underline">
      Voltar para o login
    </Link>
  );
  if (emailConfigured()) {
    return (
      <AuthShell title="Recuperar senha" subtitle="Enviaremos um link para você criar uma nova senha." footer={back}>
        <ForgotForm />
      </AuthShell>
    );
  }
  // Sem e-mail configurado no servidor: não fingimos que enviamos nada — o atendimento gera o link.
  const s = await getSettings();
  return (
    <AuthShell title="Recuperar senha" subtitle="Fale com a pizzaria para criar uma nova senha." footer={back}>
      <div className="space-y-4 text-sm text-ink-700">
        <p>Por enquanto, a troca de senha é feita pelo nosso atendimento: envie uma mensagem com o e-mail da sua conta e nós mandamos um link para você criar uma nova senha.</p>
        {siteWhatsapp(s) ? (
          <a href={whatsappLink(siteWhatsapp(s), "Olá! Esqueci a senha da minha conta no site. Meu e-mail de cadastro é: ")} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "md")}>
            <MessageCircle className="size-4" /> Pedir pelo WhatsApp
          </a>
        ) : (
          <Link href="/contato" className={buttonClass("primary", "md")}>
            Ver canais de contato
          </Link>
        )}
        <p className="text-xs text-ink-500">Você também pode fazer pedidos sem entrar na conta.</p>
      </div>
    </AuthShell>
  );
}
