// Baixa fotografias do Unsplash (licença Unsplash: uso comercial gratuito) e gera
// versões WebP otimizadas em public/images. Rode: node scripts/prepare-images.mjs
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";

const OUT = path.resolve("public/images");
const photos = [
  // [arquivo, id unsplash, largura]
  ["hero-forno", "1579751626657-72bc17010498", 2000],
  ["sobre-mesa", "1600628421055-4d30de868b8f", 1400],
  ["cta-fatia", "1600028068383-ea11a7a101f3", 1400],
  ["promo-queijo", "1595708684082-a173bb3a06c5", 1400],
  ["menu/mussarela", "1513104890138-7c749659a591", 1000],
  ["menu/margherita", "1574071318508-1cdbab80d002", 1000],
  ["menu/calabresa", "1458642849426-cfb724f15ef7", 1000],
  ["menu/pepperoni", "1628840042765-356cda07504e", 1000],
  ["menu/frango-catupiry", "1565299624946-b28f40a0ae38", 1000],
  ["menu/quatro-queijos", "1620374645498-af6bd681a0bd", 1000],
  ["menu/portuguesa", "1576458088443-04a19bb13da6", 1000],
  ["menu/champignon", "1588315029754-2dd089d39a1a", 1000],
  ["menu/rucula-tomate-seco", "1590947132387-155cc02f3212", 1000],
  ["menu/espinafre-ricota", "1593560708920-61dd98c46a4e", 1000],
  ["menu/bufala", "1604068549290-dea0e4a305ca", 1000],
  ["menu/vegetariana", "1552539618-7eec9b4d1796", 1000],
  ["menu/especial-da-casa", "1585238342024-78d387f4a707", 1000],
  ["menu/combo-familia", "1566843972142-a7fcb70de55a", 1000],
  ["menu/combo-casal", "1506354666786-959d6d497f1a", 1000],
  ["menu/refrigerante", "1581636625402-29b2a704ef13", 800],
  ["menu/suco-laranja", "1600271886742-f049cd451bba", 800],
  ["menu/agua", "1548839140-29a749e1cf4d", 800],
  ["menu/limonada", "1523371054106-bbf80586c38c", 800],
];

for (const [name, id, width] of photos) {
  const url = `https://images.unsplash.com/photo-${id}?w=${width * 1.25 | 0}&q=90&fm=jpg`;
  // curl respeita HTTPS_PROXY (ambientes com proxy corporativo)
  const buf = execFileSync("curl", ["-sfL", "--max-time", "60", url], { maxBuffer: 64 * 1024 * 1024 });
  const file = path.join(OUT, `${name}.webp`);
  await mkdir(path.dirname(file), { recursive: true });
  const out = await sharp(buf).resize({ width, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
  await writeFile(file, out);
  console.log(`${name}.webp ${(out.length / 1024).toFixed(0)} KB`);
}
// Imagem Open Graph padrão (1200x630)
const og = await sharp(path.join(OUT, "hero-forno.webp")).resize(1200, 630, { fit: "cover" }).jpeg({ quality: 82 }).toBuffer();
await writeFile(path.join(OUT, "og-default.jpg"), og);
console.log("og-default.jpg ok");
