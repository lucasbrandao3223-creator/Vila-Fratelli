/**
 * Seed essencial (seguro para produção): cria configurações padrão, categorias do cardápio,
 * grupos de opções vazios e o primeiro administrador (ADMIN_EMAIL / ADMIN_PASSWORD).
 * Não cria preços, bairros, horários nem informações da pizzaria — isso é feito no painel.
 * Pode ser executado várias vezes (idempotente).
 */
import { hash } from "@node-rs/argon2";
import { sql } from "drizzle-orm";
import { db, client, schema } from "./_db";

const CATEGORIES = [
  { slug: "pizzas-tradicionais", name: "Pizzas tradicionais", kind: "pizza" as const, sortOrder: 1, description: "Os sabores clássicos de sempre." },
  { slug: "pizzas-especiais", name: "Pizzas especiais", kind: "pizza" as const, sortOrder: 2, description: "Combinações da casa com ingredientes selecionados." },
  { slug: "pizzas-doces", name: "Pizzas doces", kind: "pizza" as const, sortOrder: 3, description: "Para fechar com chave de ouro." },
  { slug: "bebidas", name: "Bebidas", kind: "other" as const, sortOrder: 4, description: "Para acompanhar." },
  { slug: "combos", name: "Combos", kind: "other" as const, sortOrder: 5, description: "Mais sabor por um preço especial." },
];

async function main() {
  await db.insert(schema.settings).values({ id: 1, data: {} }).onConflictDoNothing();

  for (const c of CATEGORIES) await db.insert(schema.categories).values(c).onConflictDoNothing({ target: schema.categories.slug });

  const groups = await db.select().from(schema.optionGroups);
  if (!groups.length) {
    await db.insert(schema.optionGroups).values([
      { name: "Borda recheada", kind: "crust", minSelect: 0, maxSelect: 1, sortOrder: 1 },
      { name: "Adicionais", kind: "extra", minSelect: 0, maxSelect: 5, sortOrder: 2 },
    ]);
  }

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (email && password) {
    if (password.length < 10) throw new Error("ADMIN_PASSWORD precisa ter pelo menos 10 caracteres.");
    const existing = await db.select().from(schema.users).where(sql`lower(${schema.users.email}) = ${email}`);
    if (!existing.length) {
      await db.insert(schema.users).values({
        name: process.env.ADMIN_NAME || "Administrador",
        email,
        passwordHash: await hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 }),
        role: "admin",
      });
      console.log(`✔ Administrador criado: ${email}`);
    } else console.log(`• Administrador já existe: ${email}`);
  } else console.log("• ADMIN_EMAIL/ADMIN_PASSWORD não definidos — nenhum administrador criado.");

  console.log("✔ Seed essencial concluído.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => client.end());
