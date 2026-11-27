import type { Metadata } from "next";
import { requireCustomer } from "@/lib/auth/session";
import { ProfileForm, PasswordForm, DeleteAccountForm } from "./forms";
import { buttonClass } from "@/components/ui/button";
import { Download } from "lucide-react";
import { formatPhone } from "@/lib/utils";

export const metadata: Metadata = { title: "Meus dados", robots: { index: false } };

export default async function DataPage() {
  const user = await requireCustomer("/conta/dados");
  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-ink-200/70 bg-paper p-6 shadow-soft">
        <h2 className="mb-4 font-display text-xl font-semibold text-ink-900">Dados pessoais e preferências</h2>
        <ProfileForm user={{ name: user.name, email: user.email, phone: formatPhone(user.phone), marketingOptIn: user.marketingOptIn, preferences: user.preferences }} />
      </section>
      <section className="rounded-3xl border border-ink-200/70 bg-paper p-6 shadow-soft">
        <h2 className="mb-4 font-display text-xl font-semibold text-ink-900">Alterar senha</h2>
        <PasswordForm />
      </section>
      <section className="rounded-3xl border border-ink-200/70 bg-paper p-6 shadow-soft">
        <h2 className="font-display text-xl font-semibold text-ink-900">Privacidade (LGPD)</h2>
        <p className="mt-2 text-sm text-ink-600">Você pode baixar uma cópia de todos os seus dados ou excluir sua conta. Ao excluir, seus dados pessoais são anonimizados; pedidos permanecem sem identificação por obrigação fiscal.</p>
        <a href="/conta/dados/exportar" className={buttonClass("secondary", "sm", "mt-4")}>
          <Download className="size-4" /> Baixar meus dados
        </a>
        <div className="mt-6 border-t border-ink-200/70 pt-6">
          <DeleteAccountForm />
        </div>
      </section>
    </div>
  );
}
