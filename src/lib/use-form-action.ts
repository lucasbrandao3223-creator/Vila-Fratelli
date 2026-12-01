"use client";
import { useActionState, useTransition, type FormEvent } from "react";

/**
 * Igual a useActionState, mas envia via onSubmit + transition.
 * Motivo: com <form action={...}>, o React 19 limpa o formulário após cada envio — inclusive
 * quando a validação falha, apagando o que a pessoa digitou. Aqui os campos são preservados;
 * quem quiser limpar após sucesso chama form.reset() explicitamente.
 */
export const ACTION_FAILED = "Não foi possível concluir. Atualize a página e tente de novo.";

export function useFormAction<S>(action: (prev: S, fd: FormData) => Promise<S>, initial: S) {
  // Falha de rede, site atualizado no meio do uso, erro no servidor: mostra um aviso em vez de "não acontecer nada".
  const safe = async (prev: S, fd: FormData): Promise<S> => {
    try {
      return await action(prev, fd);
    } catch (e) {
      const digest = (e as { digest?: unknown } | null)?.digest;
      if (typeof digest === "string" && digest.startsWith("NEXT_")) throw e; // redirecionamentos do Next
      console.error(e);
      return { ...(prev && typeof prev === "object" ? prev : {}), ok: false, message: undefined, error: ACTION_FAILED } as S;
    }
  };
  const [state, dispatch, pending] = useActionState<S, FormData>(safe as (prev: Awaited<S>, fd: FormData) => Promise<S>, initial as Awaited<S>);
  const [transitioning, start] = useTransition();
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const fd = new FormData(e.currentTarget, submitter);
    start(() => dispatch(fd));
  };
  return [state, onSubmit, pending || transitioning] as const;
}
