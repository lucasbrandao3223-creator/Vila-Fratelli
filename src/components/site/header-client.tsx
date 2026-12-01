"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, ShoppingBag, User, X } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { LinkButton } from "@/components/ui/button";
import { cart, useCart, useCartHydrated } from "@/lib/cart/store";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Início" },
  { href: "/cardapio", label: "Cardápio" },
  { href: "/promocoes", label: "Promoções" },
  { href: "/sobre", label: "Sobre nós" },
  { href: "/avaliacoes", label: "Avaliações" },
  { href: "/contato", label: "Contato" },
];

export function CartBadgeLink({ className }: { className?: string }) {
  const state = useCart();
  const hydrated = useCartHydrated();
  const count = cart.count(state);
  const [bump, setBump] = useState(false);
  const [prev, setPrev] = useState(count);
  if (count !== prev) {
    setPrev(count);
    if (count > prev) setBump(true);
  }
  useEffect(() => {
    if (!bump) return;
    const t = setTimeout(() => setBump(false), 400);
    return () => clearTimeout(t);
  }, [bump]);
  return (
    <Link href="/carrinho" className={cn("relative grid size-11 place-items-center rounded-full text-ink-800 transition-colors hover:bg-cream-200", className)} aria-label={`Carrinho${hydrated ? `, ${count} ${count === 1 ? "item" : "itens"}` : ""}`}>
      <ShoppingBag className="size-[1.35rem]" strokeWidth={1.8} />
      {hydrated && count > 0 && (
        <span className={cn("absolute top-1 right-0.5 grid min-w-5 place-items-center rounded-full bg-rosso-500 px-1 text-[0.7rem] leading-5 font-bold text-white ring-2 ring-paper", bump && "animate-pop")}>{count > 99 ? "99+" : count}</span>
      )}
    </Link>
  );
}

export function HeaderClient({ logoUrl, userName, storeOpen, showPromos = true }: { logoUrl?: string; userName?: string | null; storeOpen: boolean; showPromos?: boolean }) {
  const nav = showPromos ? NAV : NAV.filter((n) => n.href !== "/promocoes");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <>
    <header className={cn("sticky top-0 z-50 border-b transition-[background,box-shadow,border-color] duration-300", scrolled || open ? "border-ink-200/60 bg-paper/95 shadow-[0_6px_24px_-16px_rgb(43_29_22/0.35)] backdrop-blur" : "border-transparent bg-cream-50")}>
      <div className="container-page flex h-[4.5rem] items-center gap-4">
        <Link href="/" className="shrink-0" aria-label="Vila Fratelli — página inicial">
          <Logo logoUrl={logoUrl} />
        </Link>
        <nav className="ml-6 hidden flex-1 items-center gap-1 lg:flex" aria-label="Principal">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={isActive(n.href) ? "page" : undefined}
              className={cn("relative rounded-full px-3.5 py-2 text-[0.93rem] font-semibold transition-colors", isActive(n.href) ? "text-rosso-600" : "text-ink-700 hover:text-ink-900")}
            >
              {n.label}
              {isActive(n.href) && <span className="absolute inset-x-3.5 -bottom-0.5 h-0.5 rounded-full bg-rosso-500" />}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <Link href="/conta" className="hidden size-11 place-items-center rounded-full text-ink-800 transition-colors hover:bg-cream-200 sm:grid" aria-label={userName ? `Minha conta (${userName})` : "Entrar"} title={userName ? `Olá, ${userName}` : "Entrar"}>
            <User className="size-[1.3rem]" strokeWidth={1.8} />
          </Link>
          <CartBadgeLink />
          <span className="ml-2 hidden sm:block">
            <LinkButton href="/cardapio" size="sm">
              Pedir agora
            </LinkButton>
          </span>
          <button className="grid size-11 place-items-center rounded-full text-ink-900 hover:bg-cream-200 lg:hidden" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="menu-mobile" aria-label={open ? "Fechar menu" : "Abrir menu"}>
            {open ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>
      </div>

    </header>
    {/* Fora do <header>: o backdrop-filter do cabeçalho faria o menu "fixed" ficar preso à altura dele */}
      <div id="menu-mobile" hidden={!open} className="fixed inset-x-0 top-[4.5rem] bottom-0 z-50 overflow-y-auto bg-paper lg:hidden">
        <nav className="container-page flex flex-col py-6" aria-label="Menu móvel">
          {nav.map((n, i) => (
            <Link key={n.href} href={n.href} className={cn("animate-fade-up border-b border-ink-200/60 py-4 font-display text-2xl", isActive(n.href) ? "text-rosso-600" : "text-ink-900")} style={{ animationDelay: `${i * 35}ms` }}>
              {n.label}
            </Link>
          ))}
          <Link href="/conta" className="border-b border-ink-200/60 py-4 font-display text-2xl text-ink-900">
            {userName ? "Minha conta" : "Entrar / Criar conta"}
          </Link>
          <Link href="/acompanhar" className="py-4 text-base font-semibold text-ink-600">
            Acompanhar pedido
          </Link>
          <LinkButton href="/cardapio" size="lg" className="mt-6">
            Pedir agora
          </LinkButton>
          <p className="mt-4 text-center text-sm text-ink-500">{storeOpen ? "Estamos abertos e recebendo pedidos." : "Loja fechada no momento."}</p>
        </nav>
      </div>
    </>
  );
}
