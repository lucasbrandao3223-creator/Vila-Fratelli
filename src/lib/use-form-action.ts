"use client";
import { useActionState, useTransition, type FormEvent } from "react";

/**
 * Igual a useActionState, mas envia via onSubmit + transition.
 * Motivo: com <form action={...}>, o React 19 limpa o formulário após cada envio — inclusive
 * quando a validação falha, apagando o que a pessoa digitou. Aqui os campos são preservados;
 * quem quiser limpar após sucesso chama form.reset() explicitamente.
 */
export function useFormAction<S>(action: (prev: S, fd: FormData) => Promise<S>, initial: S) {
  const [state, dispatch, pending] = useActionState<S, FormData>(action as (prev: Awaited<S>, fd: FormData) => Promise<S>, initial as Awaited<S>);
  const [transitioning, start] = useTransition();
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const fd = new FormData(e.currentTarget, submitter);
    start(() => dispatch(fd));
  };
  return [state, onSubmit, pending || transitioning] as const;
}
