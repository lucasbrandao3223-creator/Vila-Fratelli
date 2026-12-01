import { describe, expect, it } from "vitest";
import { matchNeighborhoods, searchKey } from "@/components/site/neighborhood-picker";

const list = [{ name: "Jardim Amanda I" }, { name: "Jardim Amanda II" }, { name: "Jardim Rosolém" }, { name: "Parque Ortolândia" }, { name: "Vila São Pedro" }, { name: "Remanso Campineiro" }];

describe("busca de bairro digitado", () => {
  it("ignora acentos e maiúsculas", () => expect(searchKey("ROSOLÉM")).toBe("rosolem"));
  it("entende abreviações", () => {
    expect(matchNeighborhoods(list, "jd amanda").map((n) => n.name)).toEqual(["Jardim Amanda I", "Jardim Amanda II"]);
    expect(matchNeighborhoods(list, "pq ortolandia").map((n) => n.name)).toEqual(["Parque Ortolândia"]);
    expect(matchNeighborhoods(list, "vl sao pedro").map((n) => n.name)).toEqual(["Vila São Pedro"]);
  });
  it("acha por parte do nome, em qualquer ordem", () => {
    expect(matchNeighborhoods(list, "rosolem").map((n) => n.name)).toEqual(["Jardim Rosolém"]);
    expect(matchNeighborhoods(list, "campineiro remanso").map((n) => n.name)).toEqual(["Remanso Campineiro"]);
  });
  it("não inventa bairro que não existe", () => expect(matchNeighborhoods(list, "Centro")).toEqual([]));
});
