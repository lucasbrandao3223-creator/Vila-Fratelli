"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { clientIp } from "@/lib/auth/request";
import { destroySession, getCurrentUser, requireStaff } from "@/lib/auth/session";
import { login } from "@/lib/services/auth";
import { isStaff } from "@/lib/auth/permissions";
import { emailSchema } from "@/lib/validation/schemas";
import { audit } from "@/lib/services/audit";
import { getSettings, saveSettings } from "@/lib/services/settings";
import type { AdminState } from "@/components/admin/action-form";

export async function adminLoginAction(_: (AdminState & { email?: string }) | null, fd: FormData): Promise<AdminState & { email?: string }> {
  const email = String(fd.get("email") ?? "").slice(0, 120);
  const parsed = z.object({ email: emailSchema, password: z.string().min(1).max(128) }).safeParse({ email, password: fd.get("password") });
  if (!parsed.success) return { error: "Informe e-mail e senha.", email };
  const r = await login(parsed.data.email, parsed.data.password, await clientIp());
  if (!r.ok) return { error: r.error, email };
  if (!isStaff(r.role)) {
    await destroySession();
    return { error: "Acesso restrito à equipe da pizzaria.", email };
  }
  const u = await getCurrentUser();
  await audit(u, "login", "session");
  redirect("/admin");
}

export async function adminLogoutAction() {
  const u = await getCurrentUser();
  if (u) await audit(u, "logout", "session");
  await destroySession();
  redirect("/admin/login");
}

/** Abrir/pausar o recebimento de pedidos rapidamente pelo topo do painel. */
export async function toggleStoreAction(fd: FormData) {
  const user = await requireStaff("orders");
  const open = fd.get("open") === "1";
  const s = await getSettings();
  await saveSettings({ ordering: { ...s.ordering, acceptingOrders: open } });
  await audit(user, open ? "store_open" : "store_close", "settings");
  revalidatePath("/", "layout");
}
