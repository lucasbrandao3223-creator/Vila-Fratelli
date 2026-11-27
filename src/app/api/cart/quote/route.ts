import { quoteSchema, firstError } from "@/lib/validation/schemas";
import { quoteOrder } from "@/lib/services/orders";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOrigin, clientIp } from "@/lib/auth/request";
import { rateLimit } from "@/lib/auth/rate-limit";
import { apiError, json, readJson } from "@/lib/api";

/** Cotação do carrinho calculada no servidor (preços, taxa de entrega, cupom, recompensa). */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return apiError("Origem não permitida.", 403);
  const lim = await rateLimit(`quote:${await clientIp()}`, 120, 60);
  if (!lim.ok) return apiError("Muitas requisições. Aguarde um instante.", 429);
  let body: unknown;
  try {
    body = await readJson(req);
  } catch {
    return apiError("Requisição inválida.");
  }
  const parsed = quoteSchema.safeParse(body);
  if (!parsed.success) return apiError(firstError(parsed.error));
  const user = await getCurrentUser();
  const quote = await quoteOrder(parsed.data, user);
  return json({ ok: true, quote });
}
