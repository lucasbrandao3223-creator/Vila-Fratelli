"use client";
import { useEffect } from "react";
import { Button, LinkButton } from "@/components/ui/button";

export default function SiteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="container-page flex min-h-[55vh] flex-col items-center justify-center py-16 text-center">
      <h1 className="text-3xl font-semibold text-ink-900">Algo deu errado por aqui</h1>
      <p className="mt-3 max-w-md text-ink-600">Tivemos um problema ao carregar esta página. Seu carrinho continua salvo. Tente novamente em instantes.</p>
      {error.digest && <p className="mt-2 text-xs text-ink-400">Código: {error.digest}</p>}
      <div className="mt-8 flex gap-3">
        <Button onClick={reset}>Tentar novamente</Button>
        <LinkButton href="/" variant="secondary">
          Página inicial
        </LinkButton>
      </div>
    </div>
  );
}
