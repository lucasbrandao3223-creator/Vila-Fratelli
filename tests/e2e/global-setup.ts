import { execSync } from "node:child_process";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";

export const E2E_ADMIN = { email: "admin-e2e@teste.local", password: "Admin-e2e-2026" };

export default async function globalSetup() {
  const url = process.env.E2E_DATABASE_URL!;
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  await sql.unsafe("DROP SCHEMA IF EXISTS public CASCADE; DROP SCHEMA IF EXISTS drizzle CASCADE; CREATE SCHEMA public;");
  await migrate(drizzle(sql), { migrationsFolder: "drizzle" });
  await sql.end();
  const env = { ...process.env, DATABASE_URL: url, ADMIN_EMAIL: E2E_ADMIN.email, ADMIN_PASSWORD: E2E_ADMIN.password, ADMIN_NAME: "Admin E2E" };
  execSync("npx tsx scripts/seed.ts", { env, stdio: "inherit" });
  execSync("npx tsx scripts/seed-demo.ts", { env, stdio: "inherit" });
  // Os testes de fluxo manual rodam com a automação de status desligada; automation.spec.ts liga e testa.
  const db = postgres(url, { max: 1, onnotice: () => {} });
  await db`update settings set data = jsonb_set(data, '{automation}', '{"enabled": false}'::jsonb, true) where id = 1`;
  await db.end();
}
