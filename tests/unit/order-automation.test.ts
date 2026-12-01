import { describe, expect, it } from "vitest";
import { nextAutomaticStep, type AutomationOrder } from "@/lib/order-automation-rules";
import { settingsSchema } from "@/lib/settings-schema";

const a = settingsSchema.parse({}).automation; // padrão: confirma na hora, preparo após 5 min, 25 min de preparo
const t0 = new Date("2026-12-01T20:00:00Z");
const min = (n: number) => new Date(t0.getTime() + n * 60_000);
const order = (o: Partial<AutomationOrder>): AutomationOrder => ({ status: "received", fulfillment: "delivery", paymentMethod: "cash", paymentStatus: "pending", scheduledFor: null, since: t0, ...o });

describe("automação de status", () => {
  it("padrões ligados e coerentes", () => {
    expect(a).toMatchObject({ enabled: true, confirmAfter: 0, preparingAfter: 5, readyAfter: 25, autoDeliver: false });
  });
  it("recebido → confirmado na hora", () => {
    expect(nextAutomaticStep(a, order({}))).toEqual({ status: "confirmed", due: t0 });
  });
  it("pagamento online só confirma depois de pago", () => {
    expect(nextAutomaticStep(a, order({ paymentMethod: "online" }))).toBeNull();
    expect(nextAutomaticStep(a, order({ paymentMethod: "online", paymentStatus: "paid" }))?.status).toBe("confirmed");
  });
  it("Pix espera o pagamento só se configurado", () => {
    expect(nextAutomaticStep(a, order({ paymentMethod: "pix" }))?.status).toBe("confirmed");
    expect(nextAutomaticStep({ ...a, waitPixPayment: true }, order({ paymentMethod: "pix" }))).toBeNull();
  });
  it("confirmado → em preparo após o tempo configurado", () => {
    expect(nextAutomaticStep(a, order({ status: "confirmed" }))).toEqual({ status: "preparing", due: min(5) });
  });
  it("em preparo → saiu para entrega (entrega) ou pronto (retirada)", () => {
    expect(nextAutomaticStep(a, order({ status: "preparing" }))).toEqual({ status: "out_for_delivery", due: min(25) });
    expect(nextAutomaticStep(a, order({ status: "preparing", fulfillment: "pickup" }))).toEqual({ status: "ready_for_pickup", due: min(25) });
  });
  it("entregue automático só quando ligado", () => {
    expect(nextAutomaticStep(a, order({ status: "out_for_delivery" }))).toBeNull();
    expect(nextAutomaticStep({ ...a, autoDeliver: true }, order({ status: "out_for_delivery" }))).toEqual({ status: "delivered", due: min(30) });
  });
  it("agendado começa o preparo a tempo de chegar no horário", () => {
    const scheduledFor = min(180); // entrega desejada daqui a 3 h
    // 25 min de preparo + 30 min de entrega → começa 55 min antes
    expect(nextAutomaticStep(a, order({ status: "confirmed", scheduledFor }))).toEqual({ status: "preparing", due: min(125) });
  });
  it("finalizados não avançam", () => {
    expect(nextAutomaticStep(a, order({ status: "delivered" }))).toBeNull();
    expect(nextAutomaticStep(a, order({ status: "canceled" }))).toBeNull();
  });
});
