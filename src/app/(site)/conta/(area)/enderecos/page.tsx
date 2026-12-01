import { getSettings } from "@/lib/services/settings";
import type { Metadata } from "next";
import { MapPin } from "lucide-react";
import { requireCustomer } from "@/lib/auth/session";
import { userAddresses } from "@/lib/services/customers";
import { getActiveNeighborhoods } from "@/lib/services/store";
import { deleteAddressAction, setDefaultAddressAction } from "../../actions";
import { AddressForm } from "./address-form";
import { Badge, EmptyState } from "@/components/ui/misc";
import { ConfirmButton } from "@/components/ui/confirm";
import { formatCep } from "@/lib/utils";

export const metadata: Metadata = { title: "Endereços", robots: { index: false } };

export default async function AddressesPage() {
  const user = await requireCustomer("/conta/enderecos");
  const [addresses, neighborhoods, s] = await Promise.all([userAddresses(user.id), getActiveNeighborhoods(), getSettings()]);
  return (
    <div className="grid gap-8 xl:grid-cols-[1fr_22rem]">
      <section>
        <h2 className="mb-5 text-2xl font-semibold text-ink-900">Endereços salvos</h2>
        {addresses.length ? (
          <ul className="space-y-3">
            {addresses.map((a) => (
              <li key={a.id} className="flex flex-wrap items-start justify-between gap-3 rounded-3xl border border-ink-200/70 bg-paper p-5 shadow-soft">
                <div className="flex gap-3">
                  <MapPin className="mt-0.5 size-5 text-rosso-500" />
                  <div className="text-sm">
                    <p className="font-semibold text-ink-900">
                      {a.label} {a.isDefault && <Badge tone="green" className="ml-1">Padrão</Badge>}
                    </p>
                    <p className="text-ink-600">
                      {a.street}, {a.number}
                      {a.complement ? ` — ${a.complement}` : ""} · {a.neighborhoodName}
                      {a.cep ? ` · ${formatCep(a.cep)}` : ""}
                    </p>
                    {a.reference && <p className="text-ink-500">Ref.: {a.reference}</p>}
                    {!neighborhoods.some((n) => n.id === a.neighborhoodId) && <p className="text-rosso-600">Bairro fora da área de entrega atual.</p>}
                  </div>
                </div>
                <form className="flex gap-1">
                  <input type="hidden" name="id" value={a.id} />
                  {!a.isDefault && (
                    <button formAction={setDefaultAddressAction} className="rounded-full px-3 py-1.5 text-sm font-semibold text-ink-700 hover:bg-cream-200">
                      Tornar padrão
                    </button>
                  )}
                  <ConfirmButton variant="ghost" size="sm" title="Excluir endereço?" description={`${a.street}, ${a.number}`} confirmLabel="Excluir" formAction={deleteAddressAction}>
                    Excluir
                  </ConfirmButton>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={<MapPin className="size-7" />} title="Nenhum endereço salvo" description="Salve endereços para agilizar seus próximos pedidos." />
        )}
      </section>
      <section className="rounded-3xl border border-ink-200/70 bg-paper p-6 shadow-soft xl:self-start">
        <h2 className="mb-4 font-display text-xl font-semibold text-ink-900">Novo endereço</h2>
        <AddressForm neighborhoods={neighborhoods.map((n) => ({ id: n.id, name: n.name, feeCents: n.feeCents }))} city={s.address.city || undefined} uf={s.address.state || undefined} />
      </section>
    </div>
  );
}
