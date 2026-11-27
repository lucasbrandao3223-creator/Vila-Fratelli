"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Gift, Heart, Home, MapPin, Receipt, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/conta", label: "Visão geral", icon: Home },
  { href: "/conta/pedidos", label: "Meus pedidos", icon: Receipt },
  { href: "/conta/enderecos", label: "Endereços", icon: MapPin },
  { href: "/conta/favoritos", label: "Favoritos", icon: Heart },
  { href: "/conta/fidelidade", label: "Fidelidade", icon: Gift },
  { href: "/conta/dados", label: "Meus dados", icon: UserRound },
];

export function AccountNav() {
  const path = usePathname();
  return (
    <nav aria-label="Minha conta" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:px-0">
      {ITEMS.map((i) => {
        const active = i.href === "/conta" ? path === "/conta" : path.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} aria-current={active ? "page" : undefined} className={cn("flex shrink-0 items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition-colors", active ? "bg-ink-900 text-cream-50" : "bg-paper text-ink-700 hover:bg-cream-200 lg:bg-transparent")}>
            <i.icon className="size-4" /> {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
