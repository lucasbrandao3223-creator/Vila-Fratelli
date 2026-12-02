import { asc } from "drizzle-orm";
import { requireStaff } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getSettings } from "@/lib/services/settings";
import { saveNeighborhoodAction, deleteNeighborhoodAction, saveHoursAction, saveOrderingAction, bulkNeighborhoodsAction } from "../../actions/delivery";
import { ActionForm } from "@/components/admin/action-form";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { ConfirmButton } from "@/components/ui/confirm";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";
import { centsToInput } from "@/lib/utils";
import { WEEKDAYS } from "@/lib/time";

export const metadata = { title: "Entrega e horários" };
const lbl = "mb-1 block text-xs font-semibold text-ink-600";

export default async function DeliveryAdmin() {
  await requireStaff("delivery");
  const [hoods, hours, s] = await Promise.all([
    db.select().from(schema.neighborhoods).orderBy(asc(schema.neighborhoods.name)),
    db.select().from(schema.businessHours).orderBy(asc(schema.businessHours.dayOfWeek), asc(schema.businessHours.opensAt)),
    getSettings(),
  ]);
  const o = s.ordering;
  return (
    <div className="space-y-6">
      <AdminHeader title="Entrega e horários" description="Bairros atendidos, taxas, pedido mínimo, prazos, horários de funcionamento, retirada e agendamento." />

      <Panel id="horarios" title="Horários de funcionamento" description="Até dois turnos por dia. Fechamento menor que a abertura (ex.: 18:00 → 01:00) cruza a meia-noite. Sem horários cadastrados, a loja é controlada apenas pelo botão “Pausar pedidos”.">
        <ActionForm action={saveHoursAction} submitLabel="Salvar horários">
          <div className="space-y-2">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => {
              const rows = hours.filter((h) => h.dayOfWeek === d);
              return (
                <div key={d} className="grid items-center gap-3 rounded-2xl bg-cream-50 p-3 sm:grid-cols-[9rem_1fr_1fr]">
                  <p className="font-semibold text-ink-800">{WEEKDAYS[d]}</p>
                  {[0, 1].map((slot) => (
                    <div key={slot} className="flex flex-wrap items-center gap-2 text-sm">
                      <Checkbox name={`open_${d}_${slot}`} defaultChecked={!!rows[slot]} label={slot === 0 ? "Aberto" : "2º turno"} />
                      <Input name={`from_${d}_${slot}`} type="time" defaultValue={rows[slot]?.opensAt ?? "18:00"} className="w-28" aria-label={`${WEEKDAYS[d]} abertura turno ${slot + 1}`} />
                      <span>às</span>
                      <Input name={`to_${d}_${slot}`} type="time" defaultValue={rows[slot]?.closesAt ?? "23:00"} className="w-28" aria-label={`${WEEKDAYS[d]} fechamento turno ${slot + 1}`} />
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </ActionForm>
      </Panel>

      <Panel title="Regras de pedido">
        <ActionForm action={saveOrderingAction} submitLabel="Salvar regras">
          <div className="flex flex-wrap gap-6">
            <Checkbox name="deliveryEnabled" defaultChecked={o.deliveryEnabled} label="Entrega habilitada" />
            <Checkbox name="pickupEnabled" defaultChecked={o.pickupEnabled} label="Retirada no estabelecimento" />
            <Checkbox name="schedulingEnabled" defaultChecked={o.schedulingEnabled} label="Permitir agendamento" description="Exige horários de funcionamento cadastrados." />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Pedido mínimo geral (R$)" htmlFor="mo" hint="Cada bairro pode ter um mínimo maior.">
              <Input id="mo" name="minOrder" inputMode="decimal" defaultValue={o.minOrderCents ? centsToInput(o.minOrderCents) : ""} />
            </Field>
            <Field label="Taxa de entrega sem bairros (R$)" htmlFor="odf" hint="Vale enquanto não houver bairros cadastrados: o cliente digita o bairro. Em branco = taxa a combinar pelo WhatsApp.">
              <Input id="odf" name="openDeliveryFee" inputMode="decimal" defaultValue={o.openDeliveryFeeCents != null ? centsToInput(o.openDeliveryFeeCents) : ""} placeholder="A combinar" />
            </Field>
            <Field label="Prazo para retirada (min)" htmlFor="pe" hint="Opcional">
              <Input id="pe" name="pickupEta" type="number" min={0} defaultValue={o.pickupEtaMinutes ?? ""} />
            </Field>
            <Field label="Quantidade máx. por item" htmlFor="mq">
              <Input id="mq" name="maxQuantityPerItem" type="number" min={1} max={99} defaultValue={o.maxQuantityPerItem} />
            </Field>
            <Field label="Antecedência do agendamento (min)" htmlFor="lead">
              <Input id="lead" name="schedulingLeadMinutes" type="number" min={0} defaultValue={o.schedulingLeadMinutes} />
            </Field>
            <Field label="Intervalo entre horários (min)" htmlFor="slot">
              <Input id="slot" name="slotMinutes" type="number" min={10} max={240} defaultValue={o.slotMinutes} />
            </Field>
            <Field label="Agendar até (dias à frente)" htmlFor="days">
              <Input id="days" name="schedulingMaxDays" type="number" min={0} max={14} defaultValue={o.schedulingMaxDays} />
            </Field>
            <Field label="Mensagem quando fechado" htmlFor="cm" className="sm:col-span-2">
              <Input id="cm" name="closedMessage" defaultValue={o.closedMessage} maxLength={200} placeholder="Ex.: Abrimos hoje às 18h!" />
            </Field>
          </div>
        </ActionForm>
      </Panel>

      <Panel
        id="bairros-em-lote"
        title="Adicionar vários bairros de uma vez"
        description="Cole a lista com um bairro por linha, separando por ponto e vírgula: bairro; taxa; prazo; pedido mínimo. Só o nome e a taxa são obrigatórios. Se o bairro já existir, ele é atualizado."
      >
        <ActionForm action={bulkNeighborhoodsAction} submitLabel="Salvar bairros" resetOnSuccess>
          <Field label="Bairros" htmlFor="lines" hint="Exemplo: Jardim Amanda I; 5,00; 30-45 — o cliente digita o nome do bairro no pedido e o site encontra (aceita abreviações como “Jd”).">
            <Textarea id="lines" name="lines" rows={8} placeholder={"Jardim Amanda I; 5,00; 30-45\nJardim Rosolém; 8,00; 40-60\nRemanso Campineiro; 10,00; 45-70; 40,00"} />
          </Field>
        </ActionForm>
      </Panel>

      <Panel title="Bairros atendidos" description="Só é possível finalizar entregas para bairros ativos. Taxa 0 = entrega grátis. Enquanto não houver nenhum bairro cadastrado, o cliente digita o bairro e paga a “Taxa de entrega sem bairros” (em Regras de pedido).">
        <div className="space-y-3 divide-y divide-ink-200/60">
          {[...hoods, null].map((n) => (
            <div key={n?.id ?? "new"} className="flex flex-wrap items-end gap-2 pt-3 first:pt-0">
              {!n && <p className="w-full text-sm font-semibold text-ink-800">Novo bairro</p>}
              <ActionForm action={saveNeighborhoodAction} submitLabel={n ? "Salvar" : "Adicionar"} submitSize="sm" submitVariant={n ? "secondary" : "primary"} resetOnSuccess={!n} className="grid flex-1 items-end gap-3 space-y-0 sm:grid-cols-3 lg:grid-cols-[2fr_1fr_1fr_6rem_6rem_auto_auto]">
                {n && <input type="hidden" name="id" value={n.id} />}
                <label>
                  <span className={lbl}>Bairro</span>
                  <Input name="name" defaultValue={n?.name} maxLength={80} />
                </label>
                <label>
                  <span className={lbl}>Taxa (R$)</span>
                  <Input name="fee" inputMode="decimal" defaultValue={centsToInput(n?.feeCents ?? 0)} />
                </label>
                <label>
                  <span className={lbl}>Pedido mín. (R$)</span>
                  <Input name="minOrder" inputMode="decimal" defaultValue={n?.minOrderCents ? centsToInput(n.minOrderCents) : ""} />
                </label>
                <label>
                  <span className={lbl}>Prazo mín.</span>
                  <Input name="etaMin" type="number" min={1} defaultValue={n?.etaMinMinutes ?? ""} placeholder="min" />
                </label>
                <label>
                  <span className={lbl}>Prazo máx.</span>
                  <Input name="etaMax" type="number" min={1} defaultValue={n?.etaMaxMinutes ?? ""} placeholder="min" />
                </label>
                <Checkbox name="active" defaultChecked={n?.active ?? true} label="Ativo" className="pb-3" />
              </ActionForm>
              {n && (
                <ActionForm action={deleteNeighborhoodAction} hideSubmit className="space-y-0">
                  <input type="hidden" name="id" value={n.id} />
                  <ConfirmButton submit variant="ghost" title={`Excluir "${n.name}"?`} description="Para pausar entregas temporariamente, apenas desative.">
                    Excluir
                  </ConfirmButton>
                </ActionForm>
              )}
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
