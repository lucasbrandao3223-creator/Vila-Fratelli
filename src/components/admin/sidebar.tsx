"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LockKeyhole, ChefHat, BarChart3, Boxes, ClipboardList, Cog, Gift, MapPinned, Menu, MessageSquareQuote, Percent, ScrollText, ShieldCheck, Ticket, Users, X, ExternalLink, LayoutList } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { cn } from "@/lib/utils";
import type { Permission } from "@/lib/auth/permissions";

const NAV: { href: string; label: string; icon: typeof BarChart3; perm: Permission; group: string }[] = [
  { href: "/admin", label: "Dashboard", icon: BarChart3, perm: "dashboard", group: "Operação" },
  { href: "/admin/pedidos", label: "Pedidos", icon: ClipboardList, perm: "orders", group: "Operação" },
  { href: "/admin/cozinha", label: "Cozinha", icon: ChefHat, perm: "orders", group: "Operação" },
  { href: "/admin/clientes", label: "Clientes", icon: Users, perm: "customers", group: "Operação" },
  { href: "/admin/avaliacoes", label: "Avaliações", icon: MessageSquareQuote, perm: "reviews", group: "Operação" },
  { href: "/admin/produtos", label: "Produtos", icon: Boxes, perm: "catalog", group: "Cardápio" },
  { href: "/admin/cardapio", label: "Categorias e opções", icon: LayoutList, perm: "catalog", group: "Cardápio" },
  { href: "/admin/promocoes", label: "Promoções", icon: Percent, perm: "marketing", group: "Marketing" },
  { href: "/admin/cupons", label: "Cupons", icon: Ticket, perm: "marketing", group: "Marketing" },
  { href: "/admin/fidelidade", label: "Fidelidade", icon: Gift, perm: "marketing", group: "Marketing" },
  { href: "/admin/entrega", label: "Entrega e horários", icon: MapPinned, perm: "delivery", group: "Loja" },
  { href: "/admin/configuracoes", label: "Configurações", icon: Cog, perm: "settings", group: "Loja" },
  { href: "/admin/equipe", label: "Equipe", icon: ShieldCheck, perm: "team", group: "Loja" },
  { href: "/admin/logs", label: "Registro de atividades", icon: ScrollText, perm: "logs", group: "Loja" },
  { href: "/admin/seguranca", label: "Minha segurança", icon: LockKeyhole, perm: "dashboard", group: "Conta" },
];

export function AdminSidebar({ allowed, pending }: { allowed: Permission[]; pending: number }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState(path);
  if (last !== path) {
    setLast(path);
    setOpen(false);
  }
  const items = NAV.filter((n) => allowed.includes(n.perm));
  const groups = Array.from(new Set(items.map((i) => i.group)));
  const nav = (
    <nav aria-label="Painel" className="space-y-6">
      {groups.map((g) => (
        <div key={g}>
          <p className="mb-2 px-3 text-[0.72rem] font-bold tracking-[0.16em] text-cream-200/85 uppercase">{g}</p>
          <ul className="space-y-0.5">
            {items
              .filter((i) => i.group === g)
              .map((i) => {
                const active = i.href === "/admin" ? path === "/admin" : path.startsWith(i.href);
                return (
                  <li key={i.href}>
                    <Link href={i.href} aria-current={active ? "page" : undefined} className={cn("flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors", active ? "bg-white/10 text-white" : "text-cream-100/90 hover:bg-white/5 hover:text-white")}>
                      <i.icon className="size-4.5" />
                      <span className="flex-1">{i.label}</span>
                      {i.href === "/admin/pedidos" && pending > 0 && <span className="rounded-full bg-rosso-500 px-2 py-0.5 text-xs font-bold text-white">{pending}</span>}
                    </Link>
                  </li>
                );
              })}
          </ul>
        </div>
      ))}
      <Link href="/" target="_blank" className="flex items-center gap-2 px-3 text-sm text-cream-100/85 hover:text-white">
        <ExternalLink className="size-4" /> Ver site
      </Link>
    </nav>
  );
  return (
    <>
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between bg-ink-900 px-4 lg:hidden print:hidden">
        <Link href="/admin" aria-label="Painel — início">
          <Logo light tagline={false} className="px-3 py-2" />
        </Link>
        <button onClick={() => setOpen((v) => !v)} className="grid size-11 place-items-center rounded-full text-white hover:bg-white/10" aria-label={open ? "Fechar menu" : "Abrir menu"} aria-expanded={open}>
          {open ? <X className="size-6" /> : <Menu className="size-6" />}
        </button>
      </header>
      {open && <div className="fixed inset-0 top-16 z-40 overflow-y-auto bg-ink-900 p-4 lg:hidden">{nav}</div>}
      <aside className="sticky top-0 hidden h-dvh w-64 print:!hidden shrink-0 overflow-y-auto bg-ink-900 p-5 lg:block">
        <Link href="/admin" className="mb-8 block px-1">
          <Logo light />
          <span className="mt-2 block text-[0.7rem] font-bold tracking-[0.18em] text-cream-200/85 uppercase">Painel administrativo</span>
        </Link>
        {nav}
      </aside>
    </>
  );
}
