import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { randomToken } from "@/lib/auth/crypto";

/**
 * Tabelas criadas automaticamente na primeira vez que são usadas (o site publicado não roda
 * migrações sozinho). Todas com RLS ligado, como as demais: só o servidor do site acessa.
 */
let ready: Promise<void> | null = null;
export function ensureRuntimeTables() {
  ready ??= db
    .execute(
      sql`create table if not exists app_secrets (key text primary key, value text not null, created_at timestamptz not null default now());
          alter table app_secrets enable row level security;
          create table if not exists push_subscriptions (endpoint text primary key, user_id uuid not null references users(id) on delete cascade, p256dh text not null, auth text not null, user_agent text, created_at timestamptz not null default now());
          alter table push_subscriptions enable row level security;
          create table if not exists user_totp (user_id uuid primary key references users(id) on delete cascade, secret text not null, enabled boolean not null default false, recovery jsonb not null default '[]'::jsonb, created_at timestamptz not null default now());
          alter table user_totp enable row level security;
          create table if not exists site_page_views (day date not null, path text not null, views integer not null default 0, primary key (day, path));
          alter table site_page_views enable row level security;
          create table if not exists site_daily_visitors (day date not null, visitor text not null, primary key (day, visitor));
          alter table site_daily_visitors enable row level security;`,
    )
    .then(() => undefined)
    .catch((e) => {
      ready = null;
      throw e;
    });
  return ready;
}

/** Segredo do sistema guardado no banco (gerado uma vez). Nunca vai para o navegador. */
export async function appSecret(key: string, create: () => string | Promise<string> = () => randomToken(32)) {
  await ensureRuntimeTables();
  const { rows } = await db.execute<{ value: string }>(sql`select value from app_secrets where key = ${key}`);
  if (rows[0]) return rows[0].value;
  const value = await create();
  await db.execute(sql`insert into app_secrets (key, value) values (${key}, ${value}) on conflict (key) do nothing`);
  const again = await db.execute<{ value: string }>(sql`select value from app_secrets where key = ${key}`);
  return again.rows[0]!.value;
}
