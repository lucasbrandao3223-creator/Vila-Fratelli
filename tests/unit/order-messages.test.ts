import { describe, expect, it } from "vitest";
import { statusWhatsappMessage } from "@/lib/order-messages";

describe("mensagem de WhatsApp por etapa", () => {
  const base = { number: 1042, customerName: "Maria da Silva", fulfillment: "delivery" as const };
  it("saiu para entrega", () => {
    const m = statusWhatsappMessage({ ...base, status: "out_for_delivery" }, "Vila Fratelli Pizzaria", "https://site/pedido/abc");
    expect(m).toContain("Olá, Maria!");
    expect(m).toContain("#1042 saiu para entrega");
    expect(m).toContain("https://site/pedido/abc");
  });
  it("cancelado com motivo", () => {
    expect(statusWhatsappMessage({ ...base, status: "canceled", cancelReason: "endereço fora da área" }, "Vila Fratelli", "u")).toContain("foi cancelado: endereço fora da área");
  });
});
