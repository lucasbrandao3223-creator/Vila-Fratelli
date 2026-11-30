import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) console.warn("[db] DATABASE_URL não configurada — consultas ao banco vão falhar. Veja .env.example.");

// Reaproveita a conexão entre recargas do servidor de desenvolvimento.
const globalForDb = globalThis as unknown as { __vfSql?: ReturnType<typeof postgres> };
const client =
  globalForDb.__vfSql ??
  postgres(url || "postgres://not-configured@127.0.0.1:1/none", {
    max: Number(process.env.DATABASE_POOL_MAX ?? 10),
    connect_timeout: Number(process.env.DATABASE_CONNECT_TIMEOUT ?? 10), // segundos: falha rápido em vez de travar
    idle_timeout: 20, // libera conexões ociosas (importante em funções serverless)
    ssl: process.env.DATABASE_SSL === "true" ? "require" : undefined,
    prepare: process.env.DATABASE_PREPARE !== "false", // desative com poolers em modo transaction (ex.: Supabase :6543)
  });
if (process.env.NODE_ENV !== "production") globalForDb.__vfSql = client;

export const db = drizzle(client, { schema, casing: undefined });
export type DB = typeof db;
export type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];
export { schema };
