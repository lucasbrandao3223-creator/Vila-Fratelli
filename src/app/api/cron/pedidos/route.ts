import { timingSafeEqual } from "node:crypto";
import { json } from "@/lib/api";
import { advanceDueOrders } from "@/lib/services/order-automation";
import { cronToken } from "@/lib/services/realtime-clock";

/**
 * "Relógio" da automação de pedidos: chamado a cada minuto (pelo agendador do Supabase ou por um
 * serviço externo), avança os pedidos com etapa vencida mesmo sem ninguém com o site aberto.
 * Protegido por um código secreto (?token=...) gerado pelo próprio site.
 */
export async function GET(req: Request) {
  const given = new URL(req.url).searchParams.get("token") ?? req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  const expected = await cronToken();
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return json({ ok: false }, 401);
  const changed = await advanceDueOrders({ force: true });
  return json({ ok: true, changed });
}
