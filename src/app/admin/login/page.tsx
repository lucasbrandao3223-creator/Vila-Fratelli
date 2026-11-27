import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { isStaff } from "@/lib/auth/permissions";
import { Logo } from "@/components/ui/logo";
import { AdminLoginForm } from "./form";

export const metadata: Metadata = { title: "Painel — Entrar", robots: { index: false, follow: false } };

export default async function AdminLogin() {
  const u = await getCurrentUser();
  if (u && isStaff(u.role)) redirect("/admin");
  return (
    <main id="conteudo" className="grid min-h-dvh place-items-center bg-ink-900 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo light />
          <p className="mt-3 text-sm text-cream-300/70">Painel administrativo</p>
        </div>
        <div className="rounded-3xl bg-paper p-7 shadow-lift">
          <h1 className="mb-5 text-2xl font-semibold text-ink-900">Entrar</h1>
          <AdminLoginForm />
        </div>
      </div>
    </main>
  );
}
