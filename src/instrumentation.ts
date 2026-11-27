import type { Instrumentation } from "next";

/**
 * Registra erros do servidor em formato estruturado (JSON), sem dados pessoais:
 * apenas rota, método e mensagem. Para monitoramento externo (Sentry etc.), integre aqui.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const e = err as Error & { digest?: string };
  console.error(
    JSON.stringify({
      level: "error",
      msg: "request_error",
      time: new Date().toISOString(),
      path: request.path.split("?")[0],
      method: request.method,
      route: context.routePath,
      routeType: context.routeType,
      digest: e?.digest,
      error: e?.message,
      stack: process.env.NODE_ENV === "production" ? undefined : e?.stack,
    }),
  );
};
