import { readFile } from "node:fs/promises";
import path from "node:path";
import { readMediaFromDb, uploadDir } from "@/lib/services/storage";

const HEADERS = {
  "Content-Type": "image/webp",
  "Cache-Control": "public, max-age=31536000, immutable",
  "CDN-Cache-Control": "public, max-age=31536000, immutable", // a CDN da Vercel guarda a imagem: o banco é lido uma vez só
  "X-Content-Type-Options": "nosniff",
};

/** Serve imagens enviadas pelo painel (disco local ou banco). Bloqueia path traversal. */
export async function GET(_req: Request, ctx: RouteContext<"/media/[...path]">) {
  const { path: parts } = await ctx.params;
  if (!parts.length || parts.some((p) => !/^[A-Za-z0-9._-]+$/.test(p) || p.startsWith("."))) return new Response("Not found", { status: 404 });
  const base = uploadDir();
  const file = path.resolve(base, ...parts);
  if (!file.startsWith(base + path.sep) || !file.endsWith(".webp")) return new Response("Not found", { status: 404 });
  try {
    const data = await readFile(file);
    return new Response(new Uint8Array(data), { headers: HEADERS });
  } catch {
    /* não está no disco: tenta o banco */
  }
  const fromDb = await readMediaFromDb(parts.join("/"));
  if (fromDb) return new Response(new Uint8Array(fromDb), { headers: HEADERS });
  return new Response("Not found", { status: 404 });
}
