"use client";
import { useRef, type ReactNode } from "react";
import { Button } from "./button";

/** Botão que pede confirmação antes de executar uma ação importante (usa <dialog> nativo: acessível e leve). */
export function ConfirmButton({
  children,
  title,
  description,
  confirmLabel = "Confirmar",
  onConfirm,
  variant = "secondary",
  size = "sm",
  className,
  formAction,
  danger = true,
  submit = false,
}: {
  children: ReactNode;
  title: string;
  description?: string;
  confirmLabel?: string;
  onConfirm?: () => void;
  variant?: "secondary" | "ghost" | "danger" | "primary" | "subtle";
  size?: "sm" | "md";
  className?: string;
  formAction?: (fd: FormData) => void | Promise<void>;
  danger?: boolean;
  /** Confirmação envia o formulário que contém o botão. */
  submit?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button type="button" variant={variant} size={size} className={className} onClick={() => ref.current?.showModal()}>
        {children}
      </Button>
      <dialog ref={ref} className="m-auto w-[min(92vw,26rem)] rounded-3xl border border-ink-200 bg-paper p-0 shadow-lift backdrop:bg-ink-900/40 backdrop:backdrop-blur-[2px]">
        <div className="p-6">
          <h2 className="text-xl font-semibold text-ink-900">{title}</h2>
          {description && <p className="mt-2 text-sm leading-relaxed text-ink-600">{description}</p>}
          <div className="mt-6 flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => ref.current?.close()}>
              Cancelar
            </Button>
            {submit ? (
              <Button type="submit" variant={danger ? "danger" : "primary"} size="sm" onClick={() => setTimeout(() => ref.current?.close(), 0)}>
                {confirmLabel}
              </Button>
            ) : formAction ? (
              <Button type="submit" formAction={formAction} variant={danger ? "danger" : "primary"} size="sm" onClick={() => setTimeout(() => ref.current?.close(), 0)}>
                {confirmLabel}
              </Button>
            ) : (
              <Button
                type="button"
                variant={danger ? "danger" : "primary"}
                size="sm"
                onClick={() => {
                  ref.current?.close();
                  onConfirm?.();
                }}
              >
                {confirmLabel}
              </Button>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
