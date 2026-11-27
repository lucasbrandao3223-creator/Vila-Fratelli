import { requireCustomer } from "@/lib/auth/session";
import { AccountNav } from "./account-nav";
import { logoutAction } from "../actions";
import { LogOut } from "lucide-react";
import { isStaff } from "@/lib/auth/permissions";
import Link from "next/link";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await requireCustomer();
  return (
    <div className="container-page pt-8 pb-10 md:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Minha conta</p>
          <h1 className="mt-3 text-4xl font-semibold text-ink-900">Olá, {user.name.split(" ")[0]}!</h1>
        </div>
        <div className="flex gap-2">
          {isStaff(user.role) && (
            <Link href="/admin" className="rounded-full bg-ink-900 px-4 py-2 text-sm font-semibold text-cream-50">
              Painel administrativo
            </Link>
          )}
          <form action={logoutAction}>
            <button className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-ink-600 hover:bg-cream-200">
              <LogOut className="size-4" /> Sair
            </button>
          </form>
        </div>
      </div>
      <div className="mt-8 grid gap-8 lg:grid-cols-[14rem_1fr]">
        <AccountNav />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
