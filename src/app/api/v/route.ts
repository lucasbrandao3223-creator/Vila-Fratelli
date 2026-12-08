import { clientIp, isSameOrigin, userAgent } from "@/lib/auth/request";
import { getSettings } from "@/lib/services/settings";
import { recordPageView } from "@/lib/services/site-stats";
import { logger } from "@/lib/logger";

/** Recebe a visita de uma página (enviada pelo próprio site, sem cookies). Sempre responde 204. */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return new Response(null, { status: 204 });
  try {
    const body = (await req.json().catch(() => null)) as { p?: unknown } | null;
    if (typeof body?.p === "string") {
      const s = await getSettings();
      await recordPageView({ path: body.p, ip: await clientIp(), ua: await userAgent(), tz: s.timezone });
    }
  } catch (error) {
    logger.warn("page_view_failed", { error });
  }
  return new Response(null, { status: 204 });
}
