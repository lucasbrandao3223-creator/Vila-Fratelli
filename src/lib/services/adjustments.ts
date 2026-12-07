import "server-only";
import { eq, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getSettings, saveSettings } from "./settings";
import { getActiveNeighborhoods, getHours } from "./store";
import { storeAddressLine, type Settings } from "@/lib/settings-schema";
import { groupHours } from "@/components/site/footer";

/**
 * Ajustes recomendados aplicados pelo painel (um clique), já que o site publicado não pode ser
 * alterado direto no banco. Cada ajuste diz o que muda e só aparece enquanto ainda faz sentido.
 */
export type Adjustment = { id: string; title: string; description: string; available: boolean; waitingFor?: string };

import { normalizeDescription, normalizeIngredient, normalizeName } from "@/lib/text-normalize";
import menu from "@/data/cardapio-vila-fratelli.json";

// ───────── Fotos ilustrativas para os produtos importados sem foto ─────────
const MENU_IMAGES = new Map((menu as { categories: { products: { slug: string; name: string; image?: string }[] }[] }).categories.flatMap((c) => c.products.filter((p) => p.image).map((p) => [p.slug, { image: p.image!, name: p.name }] as const)));

async function productsWithoutPhoto() {
  const rows = await db.select({ id: schema.products.id, slug: schema.products.slug, name: schema.products.name }).from(schema.products).where(isNull(schema.products.imageUrl));
  return rows.flatMap((r) => {
    const m = MENU_IMAGES.get(r.slug);
    return m ? [{ id: r.id, imageUrl: m.image, imageAlt: r.name }] : [];
  });
}


async function productsNeedingText() {
  const rows = await db.select({ id: schema.products.id, name: schema.products.name, description: schema.products.description, ingredients: schema.products.ingredients }).from(schema.products);
  return rows
    .map((r) => {
      const name = normalizeName(r.name);
      const description = normalizeDescription(r.description);
      const ingredients = r.ingredients.map(normalizeIngredient);
      const changed = name !== r.name || description !== r.description || ingredients.join("|") !== r.ingredients.join("|");
      return changed ? { id: r.id, name, description, ingredients } : null;
    })
    .filter((r): r is NonNullable<typeof r> => !!r);
}

// ───────── Texto "Sobre nós" só com fatos cadastrados ─────────
async function factualAbout(s: Settings) {
  const [hours, cats] = await Promise.all([getHours(), db.select({ name: schema.categories.name, kind: schema.categories.kind }).from(schema.categories).where(eq(schema.categories.active, true))]);
  const address = storeAddressLine(s);
  const sizes = await db.select({ name: schema.sizes.name }).from(schema.sizes).orderBy(schema.sizes.sortOrder);
  const others = cats.filter((c) => c.kind !== "pizza").map((c) => c.name.toLocaleLowerCase("pt-BR"));
  const lines: string[] = [];
  const hhmm = (t: string) => t.replace(/^0?(\d{1,2}):00$/, "$1h").replace(/^0?(\d{1,2}):(\d{2})$/, "$1h$2");
  const groups = groupHours(hours);
  const when = groups.length === 1 && groups[0]!.label === "Seg a Dom" ? [`todos os dias, ${groups[0]!.text.split(", ").map((r) => `das ${r.split("–").map(hhmm).join(" às ")}`).join(" e ")}`] : groups.filter((g) => g.text !== "Fechado").map((g) => `${g.label.toLocaleLowerCase("pt-BR")}, ${g.text.split(", ").map((r) => `das ${r.split("–").map(hhmm).join(" às ")}`).join(" e ")}`);
  lines.push(`A ${s.store.name}${address ? ` fica ${/^(rua|avenida|av\.|alameda|travessa|estrada|rodovia|praça)/i.test(address) ? "na" : "em"} ${address.replace(/ · /g, ", ")}` : ""}.${hours.length ? ` Atendemos ${when.join("; ")}.` : ""}`);
  lines.push(
    `No cardápio, pizzas salgadas e doces${sizes.length ? ` nos tamanhos ${sizes.map((z) => z.name.toLocaleLowerCase("pt-BR")).join(", ").replace(/, ([^,]*)$/, " e $1")}` : ""}, com meio a meio e bordas recheadas${others.length ? `, além de ${others.slice(0, 8).join(", ").replace(/, ([^,]*)$/, " e $1")}` : ""}.`,
  );
  lines.push("Peça pelo site e acompanhe cada etapa do seu pedido, do preparo até a entrega.");
  return lines.join("\n\n");
}

export async function listAdjustments(): Promise<Adjustment[]> {
  const [s, hoods, hours, texts, photos] = await Promise.all([getSettings(), getActiveNeighborhoods(), getHours(), productsNeedingText(), productsWithoutPhoto()]);
  const list: Adjustment[] = [];
  if (!s.ordering.schedulingEnabled && hours.length)
    list.push({ id: "scheduling", title: "Aceitar pedidos agendados", description: "Antes de abrir (ou depois de fechar), o cliente agenda o pedido para um horário de funcionamento em vez de não conseguir pedir.", available: true });
  if (s.ordering.pickupEnabled)
    list.push({
      id: "pickup",
      title: "Desligar a retirada no balcão",
      description: "Igual ao cardápio da CityFoods, onde a retirada está desligada. O site passa a aceitar só entrega.",
      available: hoods.length > 0,
      waitingFor: hoods.length ? undefined : "Cadastre os bairros de entrega primeiro — sem bairros e sem retirada, ninguém consegue pedir.",
    });
  if (!s.store.aboutText) list.push({ id: "about", title: "Escrever o texto “Sobre nós”", description: "Um texto curto só com informações reais já cadastradas (endereço, horário e o que há no cardápio). Você pode editar depois em Configurações → Loja.", available: true });
  if (texts.length) list.push({ id: "texts", title: `Padronizar os textos de ${texts.length} produtos`, description: "Troca “Molho De Tomate, Muçarela” por “Molho de tomate, muçarela” nas descrições e ingredientes (marcas como Catupiry e Nutella continuam com maiúscula).", available: true });
  if (photos.length)
    list.push({ id: "photos", title: `Colocar foto nos ${photos.length} produtos sem foto`, description: "Usa fotos ilustrativas (geradas por IA ou de banco de imagens gratuito) no lugar do ícone. Quando tiver a foto real de um item, é só trocar em Produtos.", available: true });
  return list;
}

export async function applyAdjustments(ids: string[]) {
  const s = await getSettings();
  const done: string[] = [];
  const available = new Map((await listAdjustments()).map((a) => [a.id, a]));
  for (const id of ids) {
    const a = available.get(id);
    if (!a?.available) continue;
    if (id === "scheduling") await saveSettings({ ordering: { ...s.ordering, schedulingEnabled: true } });
    if (id === "pickup") await saveSettings({ ordering: { ...(await getSettings()).ordering, pickupEnabled: false } });
    if (id === "about") {
      const fresh = await getSettings();
      await saveSettings({ store: { ...fresh.store, aboutTitle: fresh.store.aboutTitle || "Nossa pizzaria", aboutText: await factualAbout(fresh) } });
    }
    if (id === "texts") {
      const rows = await productsNeedingText();
      await db.transaction(async (tx) => {
        for (const r of rows) await tx.update(schema.products).set({ name: r.name, description: r.description, ingredients: r.ingredients, updatedAt: sql`now()` }).where(eq(schema.products.id, r.id));
      });
    }
    if (id === "photos") {
      const rows = await productsWithoutPhoto();
      await db.transaction(async (tx) => {
        for (const r of rows) await tx.update(schema.products).set({ imageUrl: r.imageUrl, imageAlt: r.imageAlt, updatedAt: sql`now()` }).where(eq(schema.products.id, r.id));
      });
    }
    done.push(a.title);
  }
  return done;
}
