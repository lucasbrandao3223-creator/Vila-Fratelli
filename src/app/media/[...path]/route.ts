import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { uploadDir } from "@/lib/services/storage";

/** Serve imagens enviadas pelo painel (driver de armazenamento local). Bloqueia path traversal. */
export async function GET(_req: Request, ctx: RouteContext<"/media/[...path]">) {
  const { path: parts } = await ctx.params;
  if (parts.some((p) => !/^[A-Za-z0-9._-]+$/.test(p) || p.startsWith("."))) return new Response("Not found", { status: 404 });
  const base = uploadDir();
  const file = path.resolve(base, ...parts);
  if (!file.startsWith(base + path.sep) || !file.endsWith(".webp")) return new Response("Not found", { status: 404 });
  try {
    await stat(file);
    const data = await readFile(file);
    return new Response(new Uint8Array(data), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
