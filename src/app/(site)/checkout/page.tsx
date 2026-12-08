import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getSettings, onlinePaymentAvailable } from "@/lib/services/settings";
import { getActiveNeighborhoods, getStoreStatus } from "@/lib/services/store";
import { getCurrentUser } from "@/lib/auth/session";
import { userAddresses } from "@/lib/services/customers";
import { getBalance } from "@/lib/services/loyalty";
import { CheckoutForm } from "@/components/site/checkout-form";
import { alcoholicProductIds } from "@/lib/services/catalog";
import { siteWhatsapp } from "@/lib/settings-schema";

export const metadata: Metadata = { title: "Finalizar pedido", robots: { index: false } };

export default async function CheckoutPage() {
  const [s, status, neighborhoods, user] = await Promise.all([getSettings(), getStoreStatus(), getActiveNeighborhoods(), getCurrentUser()]);
  const [addresses, rewards, balance, alcoholIds] = await Promise.all([
    user ? userAddresses(user.id) : Promise.resolve([]),
    s.loyalty.enabled ? db.select().from(schema.loyaltyRewards).where(eq(schema.loyaltyRewards.active, true)).orderBy(asc(schema.loyaltyRewards.pointsCost)) : Promise.resolve([]),
    user && s.loyalty.enabled ? getBalance(user.id) : Promise.resolve(null),
    alcoholicProductIds(),
  ]);
  const p = s.payments;
  const methods = [
    p.pixEnabled && p.pixKey && { value: "pix" as const, label: "Pix", hint: "Após confirmar, mostramos o QR Code e o código copia e cola." },
    p.pixOnDeliveryEnabled && !(p.pixEnabled && p.pixKey) && { value: "pix_on_delivery" as const, label: "Pix na entrega", hint: "Você paga por Pix na hora de receber o pedido." },
    p.cashEnabled && { value: "cash" as const, label: "Dinheiro", hint: "Pagamento na entrega ou retirada." },
    p.cardOnDeliveryEnabled && { value: "card_on_delivery" as const, label: "Cartão na entrega", hint: p.cardBrandsNote || "Crédito ou débito na maquininha." },
    onlinePaymentAvailable(s) && { value: "online" as const, label: "Pagar online", hint: "Cartão ou Pix pelo Mercado Pago, em ambiente seguro." },
  ].filter(Boolean) as { value: "pix" | "pix_on_delivery" | "cash" | "card_on_delivery" | "online"; label: string; hint: string }[];

  return (
    <div className="container-page pt-8 pb-16 md:pt-12">
      <p className="eyebrow">Quase lá</p>
      <h1 className="mt-3 text-4xl font-semibold text-ink-900 sm:text-5xl">Finalizar pedido</h1>
      <CheckoutForm
        user={user ? { name: user.name, email: user.email, phone: user.phone ?? "", preferences: user.preferences } : null}
        addresses={addresses.filter((a) => a.neighborhoodId && neighborhoods.some((n) => n.id === a.neighborhoodId)).map((a) => ({ id: a.id, label: a.label, cep: a.cep ?? "", street: a.street, number: a.number, complement: a.complement ?? "", neighborhoodId: a.neighborhoodId!, reference: a.reference ?? "", isDefault: a.isDefault }))}
        openDeliveryFeeCents={s.ordering.openDeliveryFeeCents}
        neighborhoods={neighborhoods.map((n) => ({ id: n.id, name: n.name, feeCents: n.feeCents, eta: n.etaMinMinutes && n.etaMaxMinutes ? `${n.etaMinMinutes}–${n.etaMaxMinutes} min` : null }))}
        deliveryEnabled={s.ordering.deliveryEnabled}
        pickupEnabled={s.ordering.pickupEnabled}
        whatsapp={siteWhatsapp(s)}
        alcoholIds={alcoholIds}
        storeCity={s.address.city || undefined}
        storeUf={s.address.state || undefined}
        pickupEta={s.ordering.pickupEtaMinutes}
        storeAddress={[s.address.street, s.address.number, s.address.neighborhood].filter(Boolean).join(", ")}
        methods={methods}
        status={{ open: status.open, reason: status.reason, slots: status.slots }}
        rewards={rewards.map((r) => ({ id: r.id, name: r.name, pointsCost: r.pointsCost, description: r.description ?? "" }))}
        loyaltyBalance={balance}
        timezone={s.timezone}
      />
    </div>
  );
}
