"use client";
import { NeighborhoodPicker, matchNeighborhoods, searchKey } from "./neighborhood-picker";
import { CepFinder, type CepAddress } from "./cep-finder";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AlertCircle, Bike, Clock, CreditCard, Gift, Lock, MapPin, ShoppingBag, Store } from "lucide-react";
import { cart, useCart, useCartHydrated } from "@/lib/cart/store";
import { useQuote } from "@/lib/cart/use-quote";
import { TotalsList } from "./order-summary";
import { CouponBox } from "./cart-view";
import { Button, LinkButton } from "@/components/ui/button";
import { Field, Input, Select, Textarea, Checkbox, Honeypot, HONEYPOT_FIELD } from "@/components/ui/field";
import { Alert, EmptyState } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { cn, formatMoney, onlyDigits, parseMoney, formatPhone } from "@/lib/utils";
import { formatSlotLabel } from "@/lib/time";

type Method = { value: "pix" | "pix_on_delivery" | "cash" | "card_on_delivery" | "online"; label: string; hint: string };
type Props = {
  user: { name: string; email: string; phone: string; preferences: { favoriteFulfillment?: "delivery" | "pickup"; favoritePayment?: string } } | null;
  addresses: { id: string; label: string; cep: string; street: string; number: string; complement: string; neighborhoodId: string; reference: string; isDefault: boolean }[];
  neighborhoods: { id: string; name: string; feeCents: number; eta: string | null }[];
  /** taxa quando ainda não há bairros cadastrados (null = a combinar) */
  openDeliveryFeeCents?: number | null;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  whatsapp?: string;
  alcoholIds?: string[];
  storeCity?: string;
  storeUf?: string;
  pickupEta: number | null;
  storeAddress: string;
  methods: Method[];
  status: { open: boolean; reason: string | null; slots: string[] };
  rewards: { id: string; name: string; pointsCost: number; description: string }[];
  loyaltyBalance: number | null;
  timezone: string;
};

function Section({ n, title, icon, children }: { n: number; title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-ink-200/70 bg-paper p-5 shadow-soft sm:p-7">
      <h2 className="mb-5 flex items-center gap-3 font-display text-xl font-semibold text-ink-900">
        <span className="grid size-9 place-items-center rounded-full bg-rosso-50 text-rosso-500">{icon}</span>
        <span>
          <span className="sr-only">Etapa {n}: </span>
          {title}
        </span>
      </h2>
      {children}
    </section>
  );
}

const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`);

export function CheckoutForm(props: Props) {
  const router = useRouter();
  const toast = useToast();
  const state = useCart();
  const hydrated = useCartHydrated();
  const defaultAddress = props.addresses.find((a) => a.isDefault) ?? props.addresses[0];

  const initialFulfillment: "delivery" | "pickup" =
    state.fulfillment ?? props.user?.preferences.favoriteFulfillment ?? (props.deliveryEnabled ? "delivery" : "pickup");
  const fulfillment = (state.fulfillment ?? initialFulfillment) === "delivery" && !props.deliveryEnabled ? "pickup" : (state.fulfillment ?? initialFulfillment);

  const [name, setName] = useState(props.user?.name ?? "");
  const [phone, setPhone] = useState(props.user?.phone ? formatPhone(props.user.phone) : "");
  const [email, setEmail] = useState(props.user?.email ?? "");
  const [addressId, setAddressId] = useState<string>(defaultAddress?.id ?? "new");
  const [addr, setAddr] = useState(() => ({ cep: defaultAddress?.cep ?? "", street: defaultAddress?.street ?? "", number: defaultAddress?.number ?? "", complement: defaultAddress?.complement ?? "", reference: defaultAddress?.reference ?? "" }));
  const [saveAddress, setSaveAddress] = useState(true);
  const [ageOk, setAgeOk] = useState(false);
  const hasAlcohol = !!props.alcoholIds?.length && state.lines.some((l) => props.alcoholIds!.includes(l.config.productId));
  const [when, setWhen] = useState<"now" | "scheduled">(props.status.open ? "now" : "scheduled");
  const [slot, setSlot] = useState(props.status.slots[0] ?? "");
  const pref = props.user?.preferences.favoritePayment;
  const [method, setMethod] = useState<Method["value"] | "">(props.methods.find((m) => m.value === pref)?.value ?? props.methods[0]?.value ?? "");
  const [needChange, setNeedChange] = useState(false);
  const [changeFor, setChangeFor] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [idempotencyKey] = useState(newKey);
  const [cepHood, setCepHood] = useState<string | null>(null);

  // Endereço salvo → preenche bairro do carrinho
  useEffect(() => {
    if (!hydrated || fulfillment !== "delivery") return;
    if (!state.neighborhoodId && defaultAddress && addressId === defaultAddress.id) cart.setMeta({ neighborhoodId: defaultAddress.neighborhoodId });
  }, [hydrated]); // eslint-disable-line react-hooks/exhaustive-deps

  const { quote, loading, error: quoteError } = useQuote({ ...state, fulfillment }, hydrated && state.lines.length > 0);

  if (!hydrated) return <div className="skeleton mt-8 h-[36rem]" />;
  if (state.lines.length === 0)
    return <EmptyState className="mt-8" icon={<ShoppingBag className="size-7" />} title="Seu carrinho está vazio" description="Adicione itens do cardápio para finalizar um pedido." action={<LinkButton href="/cardapio">Ver cardápio</LinkButton>} />;

  const noOrdering = !props.status.open && props.status.slots.length === 0;
  const selectedNeighborhood = props.neighborhoods.find((n) => n.id === state.neighborhoodId);
  // sem bairros cadastrados: o cliente digita o bairro (taxa padrão ou a combinar)
  const openArea = props.neighborhoods.length === 0;

  const pickAddress = (id: string) => {
    setAddressId(id);
    const a = props.addresses.find((x) => x.id === id);
    if (a) {
      setAddr({ cep: a.cep, street: a.street, number: a.number, complement: a.complement, reference: a.reference });
      cart.setMeta({ neighborhoodId: a.neighborhoodId });
    } else setAddr({ cep: "", street: "", number: "", complement: "", reference: "" });
  };

  // CEP encontrado (digitado ou escolhido pela rua): preenche a rua e escolhe o bairro atendido
  const onCepFound = (a: CepAddress) => {
    if (a.street) setAddr((x) => ({ ...x, street: a.street }));
    setErrors((e) => ({ ...e, "address.cep": "" }));
    if (openArea) {
      if (a.neighborhood) cart.setMeta({ neighborhoodName: a.neighborhood });
      window.setTimeout(() => document.getElementById(a.street ? "number" : "street")?.focus(), 50);
      return;
    }
    const exact = props.neighborhoods.find((n) => searchKey(n.name) === searchKey(a.neighborhood));
    const similar = exact ? [exact] : a.neighborhood ? matchNeighborhoods(props.neighborhoods, a.neighborhood) : [];
    if (similar.length === 1) {
      cart.setMeta({ neighborhoodId: similar[0]!.id });
      setCepHood(null);
    } else setCepHood(a.neighborhood || null);
    window.setTimeout(() => document.getElementById(a.street ? "number" : "street")?.focus(), 50);
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trap = (e.currentTarget.elements.namedItem(HONEYPOT_FIELD) as HTMLInputElement | null)?.value || undefined;
    if (submitting) return;
    setFormError(null);
    const errs: Record<string, string> = {};
    if (name.trim().length < 3) errs["customer.name"] = "Informe seu nome completo.";
    const ph = onlyDigits(phone);
    if (ph.length < 10 || ph.length > 11) errs["customer.phone"] = "Informe um telefone com DDD.";
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs["customer.email"] = "E-mail inválido.";
    if (fulfillment === "delivery") {
      if (openArea ? (state.neighborhoodName?.trim().length ?? 0) < 2 : !state.neighborhoodId) errs["address.neighborhoodId"] = openArea ? "Informe o seu bairro." : "Digite e escolha o seu bairro na lista.";
      if (addr.street.trim().length < 3) errs["address.street"] = "Informe a rua.";
      if (!addr.number.trim()) errs["address.number"] = "Informe o número.";
    }
    if (when === "scheduled" && !slot) errs.scheduledFor = "Escolha um horário.";
    if (!method) errs.paymentMethod = "Escolha a forma de pagamento.";
    if (hasAlcohol && !ageOk) errs.ageConfirmed = "Confirme que você tem 18 anos ou mais.";
    let changeForCents: number | null = null;
    if (method === "cash" && needChange) {
      changeForCents = parseMoney(changeFor);
      if (!changeForCents) errs.changeForCents = "Informe o valor para troco.";
      else if (quote && changeForCents < quote.totalCents) errs.changeForCents = `Deve ser maior ou igual ao total (${formatMoney(quote.totalCents)}).`;
    }
    setErrors(errs);
    if (Object.keys(errs).length) {
      setFormError("Revise os campos destacados.");
      document.querySelector("[aria-invalid='true']")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey,
          items: state.lines.map((l) => l.config),
          customer: { name: name.trim(), phone: ph, email: email.trim() || undefined },
          fulfillment,
          address: fulfillment === "delivery" ? { cep: addr.cep || undefined, street: addr.street, number: addr.number, complement: addr.complement || undefined, neighborhoodId: openArea ? undefined : state.neighborhoodId, neighborhoodName: openArea ? state.neighborhoodName?.trim() : undefined, reference: addr.reference || undefined } : undefined,
          scheduledFor: when === "scheduled" ? slot : null,
          paymentMethod: method,
          changeForCents,
          couponCode: state.couponCode || undefined,
          rewardId: state.rewardId || null,
          notes: notes.trim() || undefined,
          saveAddress: !!props.user && addressId === "new" && saveAddress,
          ageConfirmed: hasAlcohol ? ageOk : undefined,
          [HONEYPOT_FIELD]: trap,
        }),
      });
      const data = await res.json().catch(() => ({ ok: false, error: "Resposta inválida do servidor." }));
      if (!res.ok || !data.ok) {
        setErrors(data.fields ?? {});
        setFormError(data.error ?? "Não foi possível finalizar. Tente novamente.");
        setSubmitting(false);
        return;
      }
      cart.clear();
      cart.setMeta({ couponCode: undefined, rewardId: undefined });
      if (data.paymentUrl) window.location.href = data.paymentUrl;
      else router.replace(`/pedido/${data.token}?novo=1`);
    } catch {
      setFormError("Sem conexão com o servidor. Verifique sua internet e tente novamente — seu pedido não será duplicado.");
      setSubmitting(false);
      toast({ tone: "error", title: "Falha de conexão" });
    }
  };

  const err = (k: string) => errors[k] || undefined;

  return (
    <form onSubmit={submit} noValidate className="relative mt-8 grid gap-8 lg:grid-cols-[1fr_24rem] lg:items-start">
      <Honeypot />
      <div className="space-y-6">
        {noOrdering && (
          <Alert tone="warning" title={props.status.reason ?? "Loja fechada"}>
            No momento não é possível finalizar pedidos. Seu carrinho continua salvo.
          </Alert>
        )}
        {!props.user && (
          <Alert>
            Já tem conta?{" "}
            <Link href="/conta/entrar?next=/checkout" className="font-semibold text-rosso-600 underline-offset-4 hover:underline">
              Entre
            </Link>{" "}
            para usar endereços salvos e acumular pontos. Você também pode continuar sem cadastro.
          </Alert>
        )}

        <Section n={1} title="Seus dados" icon={<Lock className="size-4" />}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome completo" htmlFor="name" error={err("customer.name")} required className="sm:col-span-2">
              <Input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!err("customer.name")} maxLength={80} />
            </Field>
            <Field label="Telefone / WhatsApp" htmlFor="phone" error={err("customer.phone")} required>
              <Input id="phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(00) 00000-0000" value={phone} onChange={(e) => setPhone(e.target.value)} onBlur={() => setPhone(formatPhone(phone))} aria-invalid={!!err("customer.phone")} maxLength={20} />
            </Field>
            <Field label="E-mail" htmlFor="email" error={err("customer.email")} hint="Opcional — para receber a confirmação.">
              <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!err("customer.email")} maxLength={120} />
            </Field>
          </div>
        </Section>

        <Section n={2} title="Entrega ou retirada" icon={<Bike className="size-4" />}>
          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Forma de recebimento">
            {props.deliveryEnabled && (
              <button type="button" role="radio" aria-checked={fulfillment === "delivery"} onClick={() => cart.setMeta({ fulfillment: "delivery" })} className={cn("flex items-center gap-3 rounded-2xl border p-4 text-left transition-all", fulfillment === "delivery" ? "border-rosso-500 ring-2 ring-rosso-100" : "border-ink-200 hover:border-ink-300")}>
                <Bike className="size-6 text-rosso-500" />
                <span>
                  <span className="block font-semibold text-ink-900">Entrega</span>
                  <span className="text-xs text-ink-500">{selectedNeighborhood?.eta ? `Previsão ${selectedNeighborhood.eta}` : "Receba em casa"}</span>
                </span>
              </button>
            )}
            {props.pickupEnabled && (
              <button type="button" role="radio" aria-checked={fulfillment === "pickup"} onClick={() => cart.setMeta({ fulfillment: "pickup" })} className={cn("flex items-center gap-3 rounded-2xl border p-4 text-left transition-all", fulfillment === "pickup" ? "border-rosso-500 ring-2 ring-rosso-100" : "border-ink-200 hover:border-ink-300")}>
                <Store className="size-6 text-rosso-500" />
                <span>
                  <span className="block font-semibold text-ink-900">Retirar no local</span>
                  <span className="text-xs text-ink-500">{props.pickupEta ? `Pronto em ~${props.pickupEta} min` : "Sem taxa de entrega"}</span>
                </span>
              </button>
            )}
          </div>

          {fulfillment === "pickup" && props.storeAddress && (
            <p className="mt-4 flex gap-2 text-sm text-ink-600">
              <MapPin className="size-4 shrink-0 text-rosso-500" /> Retirada em: {props.storeAddress}
            </p>
          )}

          {fulfillment === "delivery" && (
            <div className="mt-5 space-y-4">
              {openArea && (
                <p className="rounded-2xl bg-cream-100 p-3 text-sm text-ink-700">
                  {props.openDeliveryFeeCents == null ? "A taxa de entrega é confirmada pela pizzaria por telefone ou WhatsApp, junto com o pedido." : `Taxa de entrega: ${formatMoney(props.openDeliveryFeeCents)}.`}
                </p>
              )}
              {props.addresses.length > 0 && (
                <Field label="Endereço" htmlFor="addressId">
                  <Select id="addressId" value={addressId} onChange={(e) => pickAddress(e.target.value)}>
                    {props.addresses.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}: {a.street}, {a.number}
                      </option>
                    ))}
                    <option value="new">+ Usar outro endereço</option>
                  </Select>
                </Field>
              )}
              <div className="grid gap-4 sm:grid-cols-6">
                <Field label="CEP" htmlFor="cep" error={err("address.cep")} hint="Digite o CEP e preenchemos a rua e o bairro." className="sm:col-span-2">
                  <CepFinder id="cep" value={addr.cep} onChange={(cep) => setAddr((x) => ({ ...x, cep }))} onFound={onCepFound} city={props.storeCity} uf={props.storeUf} invalid={!!err("address.cep")} />
                </Field>
                <Field label="Bairro" htmlFor="neighborhood" error={err("address.neighborhoodId")} required className="sm:col-span-4">
                  {openArea ? (
                    <Input
                      id="neighborhood"
                      autoComplete="address-level3"
                      value={state.neighborhoodName ?? ""}
                      onChange={(e) => cart.setMeta({ neighborhoodName: e.target.value })}
                      aria-invalid={!!err("address.neighborhoodId")}
                      maxLength={80}
                    />
                  ) : (
                  <NeighborhoodPicker
                    id="neighborhood"
                    neighborhoods={props.neighborhoods}
                    value={state.neighborhoodId}
                    onChange={(id) => cart.setMeta({ neighborhoodId: id })}
                    invalid={!!err("address.neighborhoodId")}
                    whatsapp={props.whatsapp}
                    pickupEnabled={props.pickupEnabled}
                  />
                  )}
                  {cepHood && !state.neighborhoodId && (
                    <p className="mt-1.5 rounded-2xl bg-cream-100 p-3 text-sm text-ink-700" role="status">
                      Pelo CEP, seu bairro é <strong>{cepHood}</strong>. Ele não apareceu na nossa lista de entrega — procure acima com outro nome
                      {props.whatsapp ? " ou pergunte pelo WhatsApp" : ""}.
                    </p>
                  )}
                </Field>
                <Field label="Rua / avenida" htmlFor="street" error={err("address.street")} required className="sm:col-span-4">
                  <Input id="street" autoComplete="address-line1" value={addr.street} onChange={(e) => setAddr({ ...addr, street: e.target.value })} aria-invalid={!!err("address.street")} maxLength={160} />
                </Field>
                <Field label="Número" htmlFor="number" error={err("address.number")} required className="sm:col-span-2">
                  <Input id="number" value={addr.number} onChange={(e) => setAddr({ ...addr, number: e.target.value })} aria-invalid={!!err("address.number")} maxLength={20} />
                </Field>
                <Field label="Complemento" htmlFor="complement" className="sm:col-span-3">
                  <Input id="complement" autoComplete="address-line2" placeholder="Apto, bloco…" value={addr.complement} onChange={(e) => setAddr({ ...addr, complement: e.target.value })} maxLength={80} />
                </Field>
                <Field label="Ponto de referência" htmlFor="reference" className="sm:col-span-3">
                  <Input id="reference" value={addr.reference} onChange={(e) => setAddr({ ...addr, reference: e.target.value })} maxLength={120} />
                </Field>
              </div>
              {props.user && addressId === "new" && <Checkbox label="Salvar este endereço na minha conta" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} />}
            </div>
          )}
        </Section>

        <Section n={3} title="Quando" icon={<Clock className="size-4" />}>
          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Quando receber">
            <button type="button" role="radio" aria-checked={when === "now"} disabled={!props.status.open} onClick={() => setWhen("now")} className={cn("rounded-2xl border p-4 text-left transition-all disabled:cursor-not-allowed disabled:opacity-50", when === "now" ? "border-rosso-500 ring-2 ring-rosso-100" : "border-ink-200")}>
              <span className="block font-semibold text-ink-900">O quanto antes</span>
              <span className="text-xs text-ink-500">{props.status.open ? "Começamos a preparar assim que confirmarmos." : "Indisponível — loja fechada."}</span>
            </button>
            <button type="button" role="radio" aria-checked={when === "scheduled"} disabled={props.status.slots.length === 0} onClick={() => setWhen("scheduled")} className={cn("rounded-2xl border p-4 text-left transition-all disabled:cursor-not-allowed disabled:opacity-50", when === "scheduled" ? "border-rosso-500 ring-2 ring-rosso-100" : "border-ink-200")}>
              <span className="block font-semibold text-ink-900">Agendar</span>
              <span className="text-xs text-ink-500">{props.status.slots.length ? "Escolha um horário disponível." : "Agendamento indisponível."}</span>
            </button>
          </div>
          {when === "scheduled" && props.status.slots.length > 0 && (
            <Field label="Horário" htmlFor="slot" error={err("scheduledFor")} className="mt-4">
              <Select id="slot" value={slot} onChange={(e) => setSlot(e.target.value)} aria-invalid={!!err("scheduledFor")}>
                {props.status.slots.map((s) => (
                  <option key={s} value={s}>
                    {formatSlotLabel(new Date(s), props.timezone)}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </Section>

        <Section n={4} title="Pagamento" icon={<CreditCard className="size-4" />}>
          {props.methods.length === 0 ? (
            <Alert tone="warning">Nenhuma forma de pagamento está habilitada no momento.</Alert>
          ) : (
            <div className="grid gap-3" role="radiogroup" aria-label="Forma de pagamento" aria-invalid={!!err("paymentMethod")}>
              {props.methods.map((m) => (
                <label key={m.value} className={cn("flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-all", method === m.value ? "border-rosso-500 ring-2 ring-rosso-100" : "border-ink-200 hover:border-ink-300")}>
                  <input type="radio" name="payment" value={m.value} checked={method === m.value} onChange={() => setMethod(m.value)} className="mt-1 accent-rosso-500" />
                  <span>
                    <span className="block font-semibold text-ink-900">{m.label}</span>
                    <span className="text-sm text-ink-500">{m.hint}</span>
                  </span>
                </label>
              ))}
              {err("paymentMethod") && <p className="text-sm text-rosso-600">{err("paymentMethod")}</p>}
            </div>
          )}
          {method === "cash" && (
            <div className="mt-4 space-y-3 rounded-2xl bg-cream-100 p-4">
              <Checkbox label="Preciso de troco" checked={needChange} onChange={(e) => setNeedChange(e.target.checked)} />
              {needChange && (
                <Field label="Troco para quanto?" htmlFor="change" error={err("changeForCents")}>
                  <Input id="change" inputMode="decimal" placeholder="Ex.: 100,00" value={changeFor} onChange={(e) => setChangeFor(e.target.value)} aria-invalid={!!err("changeForCents")} className="max-w-48" />
                </Field>
              )}
            </div>
          )}
        </Section>

        {props.loyaltyBalance !== null && props.rewards.length > 0 && (
          <Section n={5} title="Programa de fidelidade" icon={<Gift className="size-4" />}>
            <p className="mb-4 text-sm text-ink-600">
              Seu saldo: <strong className="text-ink-900">{props.loyaltyBalance} pontos</strong>
            </p>
            <div className="grid gap-2">
              <label className="flex items-center gap-3 rounded-2xl border border-ink-200 p-3 text-sm">
                <input type="radio" name="reward" checked={!state.rewardId} onChange={() => cart.setMeta({ rewardId: undefined })} className="accent-rosso-500" /> Não usar pontos agora
              </label>
              {props.rewards.map((r) => {
                const disabled = (props.loyaltyBalance ?? 0) < r.pointsCost;
                return (
                  <label key={r.id} className={cn("flex items-center gap-3 rounded-2xl border p-3 text-sm", state.rewardId === r.id ? "border-rosso-500" : "border-ink-200", disabled && "opacity-50")}>
                    <input type="radio" name="reward" disabled={disabled} checked={state.rewardId === r.id} onChange={() => cart.setMeta({ rewardId: r.id })} className="accent-rosso-500" />
                    <span className="flex-1">
                      <span className="font-semibold text-ink-900">{r.name}</span> <span className="text-ink-500">· {r.pointsCost} pontos</span>
                    </span>
                  </label>
                );
              })}
            </div>
            {quote?.reward && !quote.reward.ok && <p className="mt-2 text-sm text-rosso-600">{quote.reward.error}</p>}
          </Section>
        )}

        <Field label="Observações do pedido" htmlFor="notes" hint="Ex.: tocar o interfone, sem talheres.">
          <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value.slice(0, 300))} maxLength={300} rows={3} />
        </Field>
      </div>

      <aside className="space-y-4 rounded-3xl border border-ink-200/70 bg-paper p-6 shadow-soft lg:sticky lg:top-24" aria-label="Resumo do pedido">
        <h2 className="font-display text-xl font-semibold text-ink-900">Seu pedido</h2>
        <ul className="space-y-2 text-sm">
          {state.lines.map((l, i) => {
            const q = quote?.lines[i];
            return (
              <li key={l.id} className="flex justify-between gap-3">
                <span className="text-ink-700">
                  <span className="font-semibold">{l.config.quantity}×</span> {q?.ok ? q.name : l.snapshot.name}
                  {q && !q.ok && <span className="block text-rosso-600">{q.error}</span>}
                </span>
                <span className="shrink-0 tabular-nums">{q?.ok ? formatMoney(q.totalCents) : "—"}</span>
              </li>
            );
          })}
        </ul>
        <Link href="/carrinho" className="block text-sm font-semibold text-rosso-600 hover:underline">
          Editar carrinho
        </Link>
        <CouponBox code={state.couponCode} status={quote?.coupon ?? null} />
        <TotalsList quote={quote} loading={loading} fulfillment={fulfillment} />
        {quoteError && <Alert tone="error">{quoteError}</Alert>}
        {quote?.errors.map((e) => (
          <Alert key={e} tone="warning">
            {e}
          </Alert>
        ))}
        {formError && (
          <p className="flex items-start gap-2 rounded-2xl bg-rosso-50 p-3 text-sm text-rosso-700" role="alert">
            <AlertCircle className="mt-0.5 size-4 shrink-0" /> {formError}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" loading={submitting} disabled={noOrdering || !quote || props.methods.length === 0 || (quote?.errors.length ?? 0) > 0}>
          {submitting ? "Enviando pedido…" : `Confirmar pedido${quote ? ` · ${formatMoney(quote.totalCents)}` : ""}`}
        </Button>
        {hasAlcohol && (
          <div data-field="ageConfirmed">
            <Checkbox
              label="Confirmo que tenho 18 anos ou mais"
              description="Seu pedido tem bebida alcoólica. A venda é proibida para menores de 18 anos, e o entregador pode pedir um documento com foto."
              checked={ageOk}
              onChange={(e) => setAgeOk(e.target.checked)}
              aria-invalid={!!err("ageConfirmed")}
            />
            {err("ageConfirmed") && <p className="mt-1 text-sm text-rosso-600">{err("ageConfirmed")}</p>}
          </div>
        )}
        <p className="text-center text-xs leading-relaxed text-ink-500">
          Ao confirmar, você concorda com os{" "}
          <Link href="/termos" className="underline">
            Termos de uso
          </Link>{" "}
          e a{" "}
          <Link href="/privacidade" className="underline">
            Política de privacidade
          </Link>
          . Veja as regras de{" "}
          <Link href="/reembolso" className="underline">
            cancelamento e reembolso
          </Link>
          .
        </p>
      </aside>
    </form>
  );
}
