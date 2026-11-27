/**
 * Cria (ou promove) um administrador pela linha de comando.
 * Uso: npm run admin:create -- "Nome" email@dominio.com
 * A senha é pedida no terminal (não fica no histórico do shell).
 */
import { hash } from "@node-rs/argon2";
import { sql } from "drizzle-orm";
import { createInterface } from "node:readline/promises";
import { db, client, schema } from "./_db";

async function main() {
  const [name, emailRaw] = process.argv.slice(2);
  const email = emailRaw?.trim().toLowerCase();
  if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('Uso: npm run admin:create -- "Nome Completo" email@dominio.com');
    process.exitCode = 1;
    return;
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const password = await rl.question("Senha (mín. 10 caracteres, letras e números): ");
  rl.close();
  if (password.length < 10 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) throw new Error("Senha fraca.");
  const passwordHash = await hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
  const existing = await db.select().from(schema.users).where(sql`lower(${schema.users.email}) = ${email}`);
  if (existing.length) {
    await db.update(schema.users).set({ role: "admin", active: true, passwordHash, failedLogins: 0, lockedUntil: null }).where(sql`id = ${existing[0]!.id}`);
    console.log(`✔ Usuário existente promovido a administrador: ${email}`);
  } else {
    await db.insert(schema.users).values({ name, email, passwordHash, role: "admin" });
    console.log(`✔ Administrador criado: ${email}`);
  }
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => client.end());
