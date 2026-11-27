import { describe, expect, it } from "vitest";
import { buildPixPayload, crc16 } from "@/lib/payments/pix";
import { isWithinHours, scheduleSlots } from "@/lib/hours";
import { zonedToUtc } from "@/lib/time";
import { parseMoney, normalizePhone, slugify } from "@/lib/utils";

describe("Pix BR Code", () => {
  it("CRC16-CCITT conhecido", () => expect(crc16("123456789")).toBe("29B1"));
  it("gera payload válido com valor e txid", () => {
    const p = buildPixPayload({ keyType: "email", key: "Loja@Exemplo.com", merchantName: "Pizzaria Ação", merchantCity: "São Paulo", amountCents: 5990, txid: "VF-1001" });
    expect(p.startsWith("000201")).toBe(true);
    expect(p).toContain("br.gov.bcb.pix");
    expect(p).toContain("loja@exemplo.com");
    expect(p).toContain("540559.90");
    expect(p).toContain("5913PIZZARIA ACAO");
    expect(p).toContain("0506VF1001");
    expect(crc16(p.slice(0, -4))).toBe(p.slice(-4));
  });
  it("chave telefone recebe +55", () => {
    expect(buildPixPayload({ keyType: "phone", key: "(11) 98888-7777", merchantName: "A", merchantCity: "B", amountCents: 100, txid: "1" })).toContain("+5511988887777");
  });
});

describe("horários (America/Sao_Paulo)", () => {
  const hours = [{ dayOfWeek: 4, opensAt: "18:00", closesAt: "23:30" }, { dayOfWeek: 5, opensAt: "18:00", closesAt: "01:00" }];
  const at = (d: number, h: number, m = 0) => zonedToUtc(2026, 11, d, h, m);
  it("aberto/fechado em quinta 26/11", () => {
    expect(isWithinHours(hours, at(26, 19))).toBe(true);
    expect(isWithinHours(hours, at(26, 17, 59))).toBe(false);
    expect(isWithinHours(hours, at(26, 23, 30))).toBe(false);
  });
  it("atravessa meia-noite (sexta até 01:00)", () => {
    expect(isWithinHours(hours, at(28, 0, 30))).toBe(true);
    expect(isWithinHours(hours, at(28, 1, 0))).toBe(false);
  });
  it("sem horários cadastrados não bloqueia", () => expect(isWithinHours([], new Date())).toBe(true));
  it("slots respeitam antecedência e horário", () => {
    const slots = scheduleSlots({ hours, now: at(26, 19, 10), leadMinutes: 60, slotMinutes: 30, maxDays: 1 });
    expect(slots[0]!.toISOString()).toBe(at(26, 20, 30).toISOString());
    expect(slots.every((s) => isWithinHours(hours, new Date(s.getTime() - 1)))).toBe(true);
  });
});

describe("utilitários", () => {
  it("parseMoney", () => {
    expect(parseMoney("12,50")).toBe(1250);
    expect(parseMoney("R$ 1.234,56")).toBe(123456);
    expect(parseMoney("12.5")).toBe(1250);
    expect(parseMoney("abc")).toBeNull();
    expect(parseMoney("-5")).toBeNull();
  });
  it("normalizePhone", () => {
    expect(normalizePhone("+55 (11) 98888-7777")).toBe("11988887777");
    expect(normalizePhone("1234")).toBeNull();
  });
  it("slugify", () => expect(slugify("Pizza Quatro Queijos à Moda")).toBe("pizza-quatro-queijos-a-moda"));
});
