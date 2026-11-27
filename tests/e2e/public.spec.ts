import { expect, test } from "@playwright/test";

test("página inicial apresenta a marca e leva ao cardápio", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Sabor, qualidade e tradição em cada fatia!");
  await expect(page.getByText("Uma experiência de sabor preparada com carinho para você.")).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Pedir agora" }).click();
  await expect(page).toHaveURL(/\/cardapio/);
});

test("busca e filtros do cardápio", async ({ page }) => {
  await page.goto("/cardapio");
  await page.getByLabel("Buscar no cardápio").fill("búfala");
  await expect(page.getByRole("heading", { name: "Margherita de Búfala" })).toBeVisible();
  await expect(page.getByText(/1 item encontrado/)).toBeVisible();
  await page.getByRole("button", { name: /Limpar filtros/ }).click();
  await page.getByRole("tab", { name: "Bebidas" }).click();
  await expect(page).toHaveURL(/categoria=bebidas/);
  await expect(page.getByRole("heading", { name: "Limonada 500 ml" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Calabresa" })).toHaveCount(0);
});

test("SEO: sitemap, robots, dados estruturados e 404", async ({ page, request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/cardapio/margherita");
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /admin");
  await page.goto("/");
  const ld = await page.locator('script[type="application/ld+json"]').first().textContent();
  expect(JSON.parse(ld!)["@type"]).toBe("Restaurant");
  const res = await page.goto("/cardapio/nao-existe");
  expect(res?.status()).toBe(404);
  await expect(page.getByText("Essa fatia sumiu…")).toBeVisible();
});

test("cabeçalhos de segurança", async ({ request }) => {
  const res = await request.get("/");
  expect(res.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(res.headers()["x-content-type-options"]).toBe("nosniff");
  expect(res.headers()["x-powered-by"]).toBeUndefined();
});

test("robots.txt não bloqueia páginas públicas com prefixo parecido (ex.: /contato)", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  const rules = robots.split("\n").filter((l) => l.startsWith("Disallow:")).map((l) => l.replace("Disallow:", "").trim());
  const blocked = (path: string) => rules.some((r) => (r.endsWith("$") ? path === r.slice(0, -1) : path.startsWith(r)));
  for (const p of ["/contato", "/cardapio", "/promocoes", "/sobre", "/avaliacoes"]) expect(blocked(p), p).toBe(false);
  for (const p of ["/conta", "/conta/pedidos", "/admin", "/checkout"]) expect(blocked(p), p).toBe(true);
});
