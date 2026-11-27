import { getCurrentUser } from "@/lib/auth/session";
import { exportUserData } from "@/lib/services/customers";

/** LGPD — portabilidade: baixa os dados pessoais do titular em JSON. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response("Não autorizado", { status: 401 });
  const data = await exportUserData(user.id);
  return new Response(JSON.stringify(data, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="meus-dados-vila-fratelli.json"`, "Cache-Control": "no-store" },
  });
}
