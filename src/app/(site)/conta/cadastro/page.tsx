import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { AuthShell } from "../auth-shell";
import { RegisterForm } from "../auth-forms";

export const metadata: Metadata = { title: "Criar conta", robots: { index: false } };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await getCurrentUser()) redirect("/conta");
  return (
    <AuthShell title="Criar conta" subtitle="Rápido e simples. Seus dados ficam protegidos." footer={<>Já tem conta? <Link href="/conta/entrar" className="font-semibold text-rosso-600 hover:underline">Entrar</Link></>}>
      <RegisterForm next={next} />
    </AuthShell>
  );
}
