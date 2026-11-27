import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "../auth-shell";
import { ResetForm } from "../auth-forms";
import { Alert } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Redefinir senha", robots: { index: false } };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthShell title="Nova senha">
      {token ? <ResetForm token={token} /> : <Alert tone="error">Link inválido. <Link href="/conta/recuperar-senha" className="underline">Solicite um novo</Link>.</Alert>}
    </AuthShell>
  );
}
