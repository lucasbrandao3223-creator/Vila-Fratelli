import { requireStaff } from "@/lib/auth/session";
import { twoFactorEnabled } from "@/lib/services/two-factor";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { PushToggle } from "@/components/admin/push-toggle";
import { TwoFactorSetup } from "./two-factor";

export const metadata = { title: "Minha segurança" };

export default async function SecurityPage() {
  const user = await requireStaff("dashboard");
  const enabled = await twoFactorEnabled(user.id);
  return (
    <div className="space-y-6">
      <AdminHeader title="Minha segurança" description={`Conta: ${user.email}`} />
      <Panel title="Verificação em duas etapas" description="Recomendado para todos da equipe, principalmente administradores.">
        <TwoFactorSetup enabled={enabled} />
      </Panel>
      <Panel title="Aviso de pedido novo neste aparelho" description="Notificação no celular ou computador quando chegar pedido, mesmo com o site fechado.">
        <PushToggle />
      </Panel>
      <Panel title="Senha">
        <p className="text-sm text-ink-700">
          Para trocar sua senha, use “Esqueci minha senha” na tela de login{" "}
          <span className="text-ink-500">(ou peça para um administrador redefinir em Equipe).</span>
        </p>
      </Panel>
    </div>
  );
}
