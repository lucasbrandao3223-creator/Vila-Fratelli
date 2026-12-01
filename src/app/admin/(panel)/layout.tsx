import type { Metadata } from "next";
import Link from "next/link";
import { eq, sql } from "drizzle-orm";
import { LogOut } from "lucide-react";
import { requireStaff } from "@/lib/auth/session";
import { can, ROLE_LABELS, type Permission } from "@/lib/auth/permissions";
import { db, schema } from "@/lib/db";
import { getSettings } from "@/lib/services/settings";
import { AdminSidebar } from "@/components/admin/sidebar";
import { adminLogoutAction, toggleStoreAction } from "../actions/auth";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: { default: "Painel", template: "%s | Painel Vila Fratelli" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const ALL: Permission[] = ["dashboard", "orders", "customers", "catalog", "marketing", "delivery", "reviews", "settings", "team", "logs"];

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff("dashboard");
  const [s, [pending]] = await Promise.all([getSettings(), db.select({ n: sql<number>`count(*)::int` }).from(schema.orders).where(eq(schema.orders.status, "received"))]);
  const open = s.ordering.acceptingOrders;
  return (
    <div className="min-h-dvh bg-cream-50 lg:flex">
      <AdminSidebar allowed={ALL.filter((p) => can(user.role, p))} pending={Number(pending?.n ?? 0)} />
      <div className="min-w-0 flex-1">
        <div role="region" aria-label="Situação da loja" className="sticky top-16 z-30 flex flex-wrap print:hidden items-center justify-between gap-3 border-b border-ink-200/60 bg-paper/95 px-4 py-3 backdrop-blur sm:px-6 lg:top-0">
          <form action={toggleStoreAction} className="flex items-center gap-3">
            <input type="hidden" name="open" value={open ? "0" : "1"} />
            <span className={cn("inline-flex items-center gap-2 text-sm font-semibold", open ? "text-basil-700" : "text-rosso-700")}>
              <span className={cn("size-2.5 rounded-full", open ? "bg-basil-600" : "bg-rosso-500")} />
              {open ? "Recebendo pedidos" : "Pedidos pausados"}
            </span>
            {can(user.role, "orders") && <button className="rounded-full border border-ink-200 px-3 py-1.5 text-xs font-semibold text-ink-700 hover:bg-cream-100">{open ? "Pausar pedidos" : "Retomar pedidos"}</button>}
          </form>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-ink-600 sm:inline">
              {user.name} · <span className="text-ink-400">{ROLE_LABELS[user.role]}</span>
            </span>
            <form action={adminLogoutAction}>
              <button className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold text-ink-600 hover:bg-cream-200">
                <LogOut className="size-4" /> Sair
              </button>
            </form>
          </div>
        </div>
        {s.meta.demoData && (
          <div className="border-b border-[#ecd3a1] bg-[#fbf3e2] print:hidden px-4 py-2.5 text-sm text-[#7a4f0e] sm:px-6">
            <strong>Dados de demonstração ativos.</strong> Produtos, preços, bairros e cupons atuais são exemplos para teste. Revise tudo antes de publicar
            {can(user.role, "settings") ? (
              <>
                {" — "}
                <Link href="/admin/configuracoes#publicacao" className="font-semibold underline">
                  marcar como revisado
                </Link>
              </>
            ) : null}
            .
          </div>
        )}
        <main id="conteudo" className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
