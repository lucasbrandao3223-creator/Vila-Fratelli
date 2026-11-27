import type { Metadata } from "next";
import { ResetForm } from "@/app/(site)/conta/auth-forms";
import { Logo } from "@/components/ui/logo";
import { Alert } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Painel — Nova senha", robots: { index: false } };

export default async function AdminReset({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <main className="grid min-h-dvh place-items-center bg-ink-900 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Logo light />
        </div>
        <div className="rounded-3xl bg-paper p-7">{token ? <ResetForm token={token} loginHref="/admin/login" /> : <Alert tone="error">Link inválido.</Alert>}</div>
      </div>
    </main>
  );
}
