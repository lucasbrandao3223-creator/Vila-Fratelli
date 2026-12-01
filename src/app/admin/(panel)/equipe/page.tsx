import { asc, inArray } from "drizzle-orm";
import { requireStaff } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getSettings } from "@/lib/services/settings";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import { createStaffAction, updateStaffAction, resetStaffPasswordAction } from "../../actions/admin-misc";
import { reset2faForStaffAction } from "../../actions/auth";
import { ConfirmButton } from "@/components/ui/confirm";
import { usersWithTwoFactor } from "@/lib/services/two-factor";
import { ActionForm } from "@/components/admin/action-form";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { Badge } from "@/components/ui/misc";
import { formatDateTime } from "@/lib/time";

export const metadata = { title: "Equipe" };

export default async function TeamAdmin() {
  const me = await requireStaff("team");
  const with2fa = await usersWithTwoFactor();
  const [staff, s] = await Promise.all([db.select().from(schema.users).where(inArray(schema.users.role, ["attendant", "manager", "admin"])).orderBy(asc(schema.users.name)), getSettings()]);
  return (
    <div className="space-y-6">
      <AdminHeader title="Equipe e permissões" description="Atendente: pedidos e avaliações. Gerente: + cardápio, clientes, marketing e entrega. Administrador: acesso total, incluindo configurações, equipe e registros." />
      <Panel title="Adicionar pessoa">
        <ActionForm action={createStaffAction} submitLabel="Adicionar" resetOnSuccess>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Nome" htmlFor="sn"><Input id="sn" name="name" maxLength={80} /></Field>
            <Field label="E-mail" htmlFor="se"><Input id="se" name="email" type="email" maxLength={120} /></Field>
            <Field label="Perfil" htmlFor="sr">
              <Select id="sr" name="role" defaultValue="attendant">
                <option value="attendant">Atendente</option>
                <option value="manager">Gerente</option>
                <option value="admin">Administrador</option>
              </Select>
            </Field>
            <Field label="Senha inicial" htmlFor="sp" hint="Mín. 8, letras e números"><Input id="sp" name="password" type="password" autoComplete="new-password" maxLength={128} /></Field>
          </div>
        </ActionForm>
      </Panel>
      <Panel title="Pessoas com acesso">
        <ul className="divide-y divide-ink-200/60">
          {staff.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-4 py-4">
              <div className="min-w-48 flex-1">
                <p className="font-semibold text-ink-900">
                  {u.name} {u.id === me.id && <Badge tone="outline">você</Badge>} {!u.active && <Badge tone="red">Inativo</Badge>}
                </p>
                <p className="text-sm text-ink-500">{u.email}</p>
                <p className="text-xs text-ink-400">Último acesso: {u.lastLoginAt ? formatDateTime(u.lastLoginAt, s.timezone) : "nunca"}</p>
              </div>
              <ActionForm action={updateStaffAction} submitLabel="Salvar" submitSize="sm" submitVariant="secondary" className="flex flex-wrap items-center gap-3 space-y-0">
                <input type="hidden" name="id" value={u.id} />
                <select name="role" defaultValue={u.role} className="field-input w-44" aria-label="Perfil">
                  {(["attendant", "manager", "admin"] as const).map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                  <option value="customer">Remover acesso ao painel</option>
                </select>
                <Checkbox name="active" defaultChecked={u.active} label="Ativo" />
              </ActionForm>
              <details className="text-sm">
                <summary className="cursor-pointer font-semibold text-ink-600">Redefinir senha</summary>
                <ActionForm action={resetStaffPasswordAction} submitLabel="Definir senha" submitSize="sm" resetOnSuccess className="mt-2">
                  <input type="hidden" name="id" value={u.id} />
                  <Input name="password" type="password" autoComplete="new-password" placeholder="Nova senha" aria-label="Nova senha" />
                </ActionForm>
              </details>
              {with2fa.has(u.id) && (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  <span className="rounded-full bg-basil-50 px-2.5 py-0.5 text-xs font-semibold text-basil-700">Verificação em duas etapas ativa</span>
                  <ActionForm action={reset2faForStaffAction} hideSubmit className="space-y-0">
                    <input type="hidden" name="id" value={u.id} />
                    <ConfirmButton submit variant="ghost" title={`Desligar a verificação em duas etapas de ${u.name}?`} description="Use quando a pessoa perdeu o celular. Ela entra só com a senha até ativar de novo." confirmLabel="Desligar">
                      Desligar (perdeu o celular)
                    </ConfirmButton>
                  </ActionForm>
                </div>
              )}
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
