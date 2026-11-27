import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/lib/db/schema";

if (!process.env.DATABASE_URL) throw new Error("Defina DATABASE_URL (veja .env.example).");
export const client = postgres(process.env.DATABASE_URL, { max: 1, ssl: process.env.DATABASE_SSL === "true" ? "require" : undefined, prepare: process.env.DATABASE_PREPARE !== "false", onnotice: () => {} });
export const db = drizzle(client, { schema });
export { schema };
