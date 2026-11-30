import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { isSameOrigin, clientIp } from "@/lib/auth/request";
import { rateLimit } from "@/lib/auth/rate-limit";
import { apiError, readJson } from "@/lib/api";
import { assistantEnabled, buildAssistantContext, buildAssistantNow } from "@/lib/services/assistant";
import { logger } from "@/lib/logger";

/**
 * Chat de atendimento com IA (Claude). Só responde com base nos dados cadastrados no painel.
 * Sem ferramentas e sem acesso a dados de clientes: o modelo recebe apenas informações públicas da loja.
 */
const MODEL = process.env.AI_CHAT_MODEL || "claude-opus-5-5";
const DAILY_LIMIT = Number(process.env.AI_CHAT_DAILY_LIMIT || 500);

const bodySchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(1500) }))
    .min(1)
    .max(20),
});

const FALLBACK_TEXT = "Desculpe, não consegui responder agora. Você pode ver o [cardápio](/cardapio) ou falar com a pizzaria pela página de [contato](/contato).";

let client: Anthropic | null = null;

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return apiError("Origem não permitida.", 403);
  if (!(await assistantEnabled())) return apiError("Assistente indisponível.", 503);

  let body: unknown;
  try {
    body = await readJson(req, 32 * 1024);
  } catch {
    return apiError("Requisição inválida.");
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return apiError("Mensagem inválida.");
  // Últimas mensagens apenas; começa sempre por uma mensagem do cliente
  let history = parsed.data.messages.slice(-12);
  while (history.length && history[0]!.role !== "user") history = history.slice(1);
  const last = history[history.length - 1];
  if (!last || last.role !== "user") return apiError("Mensagem inválida.");
  if (last.content.length > 600) return apiError("Mensagem muito longa (máx. 600 caracteres).");

  const ip = await clientIp();
  const perUser = await rateLimit(`assistant:${ip}`, 25, 15 * 60);
  if (!perUser.ok) return apiError("Você enviou muitas mensagens seguidas. Aguarde alguns minutos.", 429);
  const global = await rateLimit("assistant:global", DAILY_LIMIT, 24 * 3600);
  if (!global.ok) return apiError("O assistente atingiu o limite de atendimentos de hoje. Fale com a pizzaria pela página de contato.", 429);

  const [context, now] = await Promise.all([buildAssistantContext(), buildAssistantNow()]);
  client ??= new Anthropic();

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let wroteText = false;
      try {
        const response = client!.beta.messages.stream({
          model: MODEL,
          max_tokens: 4000,
          // Chat simples: esforço baixo = respostas mais rápidas e baratas
          output_config: { effort: "low" },
          // Se um filtro de segurança recusar, a API tenta automaticamente o modelo recomendado
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          system: [
            // Parte estável (instruções + cardápio) em cache; a hora atual fica fora do cache
            { type: "text", text: context, cache_control: { type: "ephemeral" } },
            { type: "text", text: now },
          ],
          messages: history.map((m) => ({ role: m.role, content: m.content })),
        });
        for await (const event of response) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            wroteText = true;
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        const final = await response.finalMessage();
        if (final.stop_reason === "refusal" && !wroteText) controller.enqueue(encoder.encode(FALLBACK_TEXT));
        logger.info("assistant_reply", {
          model: final.model,
          stop: final.stop_reason,
          input: final.usage.input_tokens,
          cacheRead: final.usage.cache_read_input_tokens,
          output: final.usage.output_tokens,
        });
      } catch (error) {
        if (error instanceof Anthropic.RateLimitError) logger.warn("assistant_rate_limited");
        else if (error instanceof Anthropic.AuthenticationError) logger.error("assistant_bad_api_key");
        else logger.error("assistant_failed", { error });
        controller.enqueue(encoder.encode(wroteText ? "\n\n(A resposta foi interrompida. Tente perguntar de novo.)" : FALLBACK_TEXT));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
