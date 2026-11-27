import "server-only";
import { asc } from "drizzle-orm";
import { db, schema } from "@/lib/db";

export async function productFormOptions() {
  const [categories, sizes, groups] = await Promise.all([
    db.select().from(schema.categories).orderBy(asc(schema.categories.sortOrder)),
    db.select().from(schema.sizes).orderBy(asc(schema.sizes.sortOrder)),
    db.select().from(schema.optionGroups).orderBy(asc(schema.optionGroups.sortOrder)),
  ]);
  return {
    categories: categories.map((c) => ({ id: c.id, name: c.name + (c.active ? "" : " (inativa)"), kind: c.kind })),
    sizes: sizes.map((s) => ({ id: s.id, name: s.name + (s.active ? "" : " (inativo)"), maxFlavors: s.maxFlavors })),
    groups: groups.map((g) => ({ id: g.id, name: g.name, kind: g.kind })),
  };
}
