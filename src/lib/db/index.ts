import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { attachDatabasePool } from "@vercel/functions";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
// Pooler do Supabase em modo transaction (porta 6543).
const transactionPooler = !!url && /:6543\//.test(url);
const supabase = !!url && /\.supabase\.(co|com)/.test(url);
export const dbConfig = {
  transactionPooler,
  ssl: supabase || process.env.DATABASE_SSL === "true",
  max: Number(process.env.DATABASE_POOL_MAX ?? (transactionPooler ? 3 : 10)),
};
if (!url) console.warn("[db] DATABASE_URL não configurada — consultas ao banco vão falhar. Veja .env.example.");

// Reaproveita a conexão entre recargas do servidor de desenvolvimento.
const globalForDb = globalThis as unknown as { __vfPool?: Pool };
const pool =
  globalForDb.__vfPool ??
  new Pool({
    connectionString: url || "postgres://not-configured@127.0.0.1:1/none",
    max: dbConfig.max,
    connectionTimeoutMillis: Number(process.env.DATABASE_CONNECT_TIMEOUT ?? 10) * 1000, // falha rápido em vez de travar
    idleTimeoutMillis: 5000, // libera conexões ociosas (importante em funções serverless)
    query_timeout: 20000, // nenhuma consulta fica esperando para sempre
    keepAlive: true,
    // Supabase usa certificado próprio; a conexão continua criptografada.
    ssl: dbConfig.ssl ? { rejectUnauthorized: false } : undefined,
  });
pool.on("error", (err) => console.error("[db] conexão encerrada:", err.message));
if (process.env.NODE_ENV !== "production") globalForDb.__vfPool = pool;
// Na Vercel: fecha conexões ociosas antes de a função ser suspensa (evita conexões "mortas")
attachDatabasePool(pool);

export const db = drizzle(pool, { schema });
export type DB = typeof db;
export type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];
export { schema };
