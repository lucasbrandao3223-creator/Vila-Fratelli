import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp, { type Metadata } from "sharp";
import { randomToken } from "@/lib/auth/crypto";
import { logger } from "@/lib/logger";

const MAX_BYTES = 8 * 1024 * 1024;
const ALLOWED = new Set(["jpeg", "png", "webp", "avif", "gif"]);

export function uploadDir() {
  const custom = process.env.UPLOAD_DIR;
  // caminho absoluto configurável; padrão escopado em ./storage/uploads (evita rastrear o projeto inteiro no build)
  return custom && path.isAbsolute(custom) ? custom : path.join(process.cwd(), "storage", "uploads");
}

export class UploadError extends Error {}

/**
 * Valida (pelo conteúdo real, não pela extensão), redimensiona e converte para WebP.
 * Remove metadados EXIF (localização etc.). Retorna a URL pública.
 */
export async function saveImage(file: File, folder: "products" | "brand" | "promotions" = "products") {
  if (!file || file.size === 0) throw new UploadError("Nenhum arquivo enviado.");
  if (file.size > MAX_BYTES) throw new UploadError("Imagem muito grande (máx. 8 MB).");
  const input = Buffer.from(await file.arrayBuffer());
  let meta: Metadata;
  try {
    meta = await sharp(input).metadata();
  } catch {
    throw new UploadError("Arquivo não é uma imagem válida.");
  }
  if (!meta.format || !ALLOWED.has(meta.format)) throw new UploadError("Formato não suportado. Use JPG, PNG ou WebP.");
  const maxW = folder === "brand" ? 800 : 1600;
  const out = await sharp(input).rotate().resize({ width: maxW, height: maxW, fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  const name = `${folder}/${Date.now()}-${randomToken(6)}.webp`;

  if (process.env.STORAGE_DRIVER === "s3") {
    const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3");
    const client = new S3Client({
      region: process.env.S3_REGION ?? "auto",
      endpoint: process.env.S3_ENDPOINT,
      forcePathStyle: !!process.env.S3_ENDPOINT,
      credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID!, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY! },
    });
    try {
      await client.send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET!, Key: name, Body: out, ContentType: "image/webp", CacheControl: "public, max-age=31536000, immutable" }));
    } catch (e) {
      logger.error("upload_s3_failed", { error: e });
      throw new UploadError("Falha ao enviar a imagem para o armazenamento em nuvem. Confira as variáveis S3_* e se o bucket existe e é público.");
    }
    return `${process.env.S3_PUBLIC_URL!.replace(/\/$/, "")}/${name}`;
  }

  const file_ = path.join(uploadDir(), name);
  try {
    await mkdir(path.dirname(file_), { recursive: true });
    await writeFile(file_, out);
  } catch {
    // Hospedagens sem disco gravável (ex.: Vercel) precisam do armazenamento em nuvem
    throw new UploadError("Não foi possível salvar a imagem neste servidor. Configure o armazenamento em nuvem (STORAGE_DRIVER=s3, ex.: Supabase Storage) — veja o README.");
  }
  return `/media/${name}`;
}
