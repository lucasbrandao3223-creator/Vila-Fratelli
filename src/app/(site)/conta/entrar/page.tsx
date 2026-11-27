import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { AuthShell } from "../auth-shell";
import { LoginForm } from "../auth-forms";

export const metadata: Metadata = { title: "Entrar", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await getCurrentUser()) redirect(next?.startsWith("/") && !next.startsWith("//") ? next : "/conta");
  return (
    <AuthShell title="Bem-vindo de volta" subtitle="Entre para acompanhar pedidos, usar endereços salvos e acumular pontos." footer={<>Ainda não tem conta? <Link href={`/conta/cadastro${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-rosso-600 hover:underline">Cadastre-se</Link></>}>
      <LoginForm next={next} />
    </AuthShell>
  );
}
