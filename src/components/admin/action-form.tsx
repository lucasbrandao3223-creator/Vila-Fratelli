"use client";
import { ACTION_FAILED, useFormAction } from "@/lib/use-form-action";
import { useEffect, useRef, type ReactNode } from "react";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type AdminState = { ok?: boolean; error?: string; message?: string; fields?: Record<string, string> } | null;
type Action = (prev: AdminState, fd: FormData) => Promise<AdminState>;

/**
 * Formulário do painel: envia via Server Action, mostra aviso de sucesso/erro
 * e destaca campos inválidos (data-field="nome" + mensagens).
 */
export function ActionForm({
  action,
  children,
  submitLabel = "Salvar",
  className,
  resetOnSuccess,
  hideSubmit,
  submitVariant = "primary",
  submitSize = "md",
  id,
}: {
  action: Action;
  children: ReactNode;
  submitLabel?: string;
  className?: string;
  resetOnSuccess?: boolean;
  hideSubmit?: boolean;
  submitVariant?: "primary" | "secondary" | "ghost" | "subtle";
  submitSize?: "sm" | "md";
  id?: string;
}) {
  const toast = useToast();
  // Avisos disparados assim que a ação termina: aparecem mesmo se o formulário sumir da tela
  // (ex.: ao marcar o pedido como entregue, o quadro de status deixa de existir).
  const notify = async (prev: AdminState, fd: FormData) => {
    let r: AdminState;
    try {
      r = await action(prev, fd);
    } catch (e) {
      const digest = (e as { digest?: unknown } | null)?.digest;
      if (typeof digest === "string" && digest.startsWith("NEXT_")) throw e;
      console.error(e);
      r = { error: ACTION_FAILED };
    }
    if (r?.ok && r.message !== "") toast({ tone: "success", title: r.message ?? "Alterações salvas" });
    else if (r?.error) toast({ tone: "error", title: r.error });
    return r;
  };
  const [state, dispatch, pending] = useFormAction(notify, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state) return;
    if (state.ok && resetOnSuccess) ref.current?.reset();
    // marca campos inválidos
    const form = ref.current;
    if (!form) return;
    form.querySelectorAll("[data-error]").forEach((el) => el.remove());
    form.querySelectorAll("[aria-invalid='true']").forEach((el) => el.removeAttribute("aria-invalid"));
    for (const [name, msg] of Object.entries(state.fields ?? {})) {
      const el = form.querySelector<HTMLElement>(`[name="${CSS.escape(name)}"]`);
      if (!el) continue;
      el.setAttribute("aria-invalid", "true");
      const p = document.createElement("p");
      p.dataset.error = "1";
      p.className = "text-sm text-rosso-600 mt-1";
      p.textContent = msg;
      el.insertAdjacentElement("afterend", p);
    }
  }, [state, resetOnSuccess]);
  return (
    <form ref={ref} id={id} onSubmit={dispatch} className={cn("space-y-4", className)} noValidate>
      {children}
      {!hideSubmit && (
        <div>
          <Button type="submit" loading={pending} variant={submitVariant} size={submitSize}>
            {submitLabel}
          </Button>
        </div>
      )}
    </form>
  );
}
