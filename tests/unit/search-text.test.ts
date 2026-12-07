import { describe, expect, it } from "vitest";
import { searchText } from "@/lib/utils";

describe("searchText", () => {
  it("encontra a muçarela com as grafias que o cliente digita", () => {
    const menu = searchText("Muçarela");
    for (const typed of ["mussarela", "Muçarela", "muzzarela", "mozarela", "mucarela", "MUSSARELA"]) expect(menu.includes(searchText(typed))).toBe(true);
  });
  it("calabreza, filé/filet e acentos", () => {
    expect(searchText("Calabresa").includes(searchText("calabreza"))).toBe(true);
    expect(searchText("Filet Mignon Acebolado").includes(searchText("file mignon"))).toBe(true);
    expect(searchText("Frango com Catupiry").includes(searchText("frango catupiry"))).toBe(false);
    expect(searchText("Água na Boca").includes(searchText("agua"))).toBe(true);
  });
});
