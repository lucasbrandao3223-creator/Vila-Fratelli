import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "../auth-shell";
import { ForgotForm } from "../auth-forms";

export const metadata: Metadata = { title: "Recuperar senha", robots: { index: false } };

export default function ForgotPage() {
  return (
    <AuthShell title="Recuperar senha" subtitle="Enviaremos um link para você criar uma nova senha." footer={<Link href="/conta/entrar" className="font-semibold text-rosso-600 hover:underline">Voltar para o login</Link>}>
      <ForgotForm />
    </AuthShell>
  );
}
