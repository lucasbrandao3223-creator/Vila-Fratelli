import { describe, expect, it } from "vitest";
import { normalizeDescription, normalizeName, normalizeIngredient } from "@/lib/text-normalize";

describe("padronização de textos importados", () => {
  it("descrição em maiúsculas por palavra vira texto normal", () => {
    expect(normalizeDescription("Molho De Tomate, Muçarela, Presunto Picado, Ovos Picados, Ervilha")).toBe("Molho de tomate, muçarela, presunto picado, ovos picados, ervilha");
  });
  it("mantém marcas com maiúscula", () => {
    expect(normalizeDescription("Molho De Tomate, Muçarela, Frango, Catupiry, Orégano")).toBe("Molho de tomate, muçarela, frango, Catupiry, orégano");
    expect(normalizeDescription("Creme De Leite, Nutella, Confete")).toBe("Creme de leite, Nutella, confete");
  });
  it("não mexe em texto que já está normal", () => {
    expect(normalizeDescription("Massa fina de Pizza, parmesão, azeite")).toBe("Massa fina de Pizza, parmesão, azeite");
    expect(normalizeDescription("Acompanha Arroz")).toBe("Acompanha Arroz");
  });
  it("nomes: só as palavras pequenas ficam minúsculas", () => {
    expect(normalizeName("Frango Com Legumes Na Manteiga")).toBe("Frango com Legumes na Manteiga");
    expect(normalizeName("Pudim De Leite Condensado")).toBe("Pudim de Leite Condensado");
  });
  it("ingredientes", () => expect(normalizeIngredient("Molho De Tomate")).toBe("Molho de tomate"));
});

describe("correções da importação", () => {
  it("fecha parêntese esquecido", () => {
    expect(normalizeName("Heineken (Long Neck")).toBe("Heineken (Long Neck)");
    expect(normalizeName("Coca-Cola (Lata)")).toBe("Coca-Cola (Lata)");
  });
  it("corrige erro de digitação conhecido", () => expect(normalizeDescription("Contra Fiet com Ovos e Cebola, Arroz")).toBe("Contra filet com ovos e cebola, arroz"));
});

describe("descrições com maiúscula no meio da lista", () => {
  it("deixa só a primeira palavra e as marcas com maiúscula", () => {
    expect(normalizeDescription("Molho de tomate, Fatias de abobrinha refogadas no alho e azeite, Muçarela, Parmesão")).toBe("Molho de tomate, fatias de abobrinha refogadas no alho e azeite, muçarela, parmesão");
    expect(normalizeDescription("Molho de tomate, Costela desfiada com cebola roxa e tomates picados, Cream cheese, Rucúla, Orégano e Azeitona")).toBe(
      "Molho de tomate, costela desfiada com cebola roxa e tomates picados, Cream Cheese, rúcula, orégano e azeitona",
    );
  });
  it("não mexe quando a única maiúscula é uma marca", () => {
    const ok = "Molho de tomate, muçarela, frango, Catupiry, orégano, azeitona";
    expect(normalizeDescription(ok)).toBe(ok);
    expect(normalizeDescription("Creme de leite, Nutella, confete")).toBe("Creme de leite, Nutella, confete");
  });
});
