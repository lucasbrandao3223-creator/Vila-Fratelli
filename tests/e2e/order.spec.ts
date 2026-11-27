import { expect, test } from "@playwright/test";
import { addPizza, adminLogin } from "./helpers";

test.describe.configure({ mode: "serial" });

let orderNumber = "";
const PHONE = "11987650001";

test("pedido completo: meio a meio + borda, cupom, retirada, dinheiro com troco", async ({ page }) => {
  // Margherita G R$57,90 / Calabresa G R$56,90 → regra "sabor mais caro" = R$57,90 + Catupiry G R$12,00
  await addPizza(page, "margherita", { half: "Calabresa", crust: "Catupiry" });
  await page.goto("/cardapio");
  await page.getByRole("button", { name: "Adicionar Suco de laranja 500 ml ao carrinho" }).click();

  await page.goto("/carrinho");
  await expect(page.getByRole("heading", { name: "Pizza Margherita / Calabresa" })).toBeVisible();
  await page.getByRole("radio", { name: "Retirada" }).click();
  await page.getByLabel("Código do cupom").fill("bemvindo10");
  await page.getByRole("button", { name: "Aplicar" }).click();
  const summary = page.getByRole("complementary", { name: "Resumo do pedido" });
  await expect(summary).toContainText("R$ 81,90"); // subtotal 69,90 + 12,00
  await expect(summary).toContainText("- R$ 8,19"); // 10%
  await expect(summary).toContainText("R$ 73,71");

  await page.getByRole("link", { name: "Finalizar pedido" }).click();
  await page.getByRole("button", { name: /Confirmar pedido/ }).click();
  await expect(page.getByText("Informe seu nome completo.")).toBeVisible();

  await page.getByLabel("Nome completo").fill("Cliente Teste E2E");
  await page.getByLabel("Telefone / WhatsApp").fill(PHONE);
  await page.getByRole("radio", { name: /Dinheiro/ }).check();
  await page.getByLabel("Preciso de troco").check();
  await page.getByLabel("Troco para quanto?").fill("50,00");
  await page.getByRole("button", { name: /Confirmar pedido/ }).click();
  await expect(page.getByText(/Deve ser maior ou igual ao total/)).toBeVisible();
  await page.getByLabel("Troco para quanto?").fill("100,00");
  await page.getByRole("button", { name: /Confirmar pedido/ }).click();

  await expect(page).toHaveURL(/\/pedido\/.+novo=1/);
  const h1 = await page.getByRole("heading", { level: 1 }).textContent();
  orderNumber = h1!.match(/#(\d+)/)![1]!;
  await expect(page.getByText("Pronto para retirada")).toBeVisible();
  await expect(page.getByText("R$ 73,71").first()).toBeVisible();
  // carrinho foi esvaziado
  await page.goto("/carrinho");
  await expect(page.getByText("Seu carrinho está vazio")).toBeVisible();
});

test("cupom de primeira compra não pode ser reutilizado pelo mesmo telefone", async ({ page }) => {
  await page.goto("/cardapio");
  await page.getByRole("button", { name: "Adicionar Refrigerante 2 litros ao carrinho" }).click();
  await page.goto("/checkout");
  await page.getByLabel("Código do cupom").fill("BEMVINDO10");
  await page.getByRole("button", { name: "Aplicar" }).click();
  await page.getByLabel("Nome completo").fill("Cliente Teste E2E");
  await page.getByLabel("Telefone / WhatsApp").fill(PHONE);
  await page.getByRole("radio", { name: "Retirar no local" }).click();
  await page.getByRole("radio", { name: /Cartão na entrega/ }).check();
  await page.getByRole("button", { name: /Confirmar pedido/ }).click();
  await expect(page.getByRole("alert").filter({ hasText: /primeira compra|já utilizou/ })).toBeVisible();
});

test("acompanhamento: admin avança status e cliente vê a mudança", async ({ page, browser }) => {
  await page.goto("/acompanhar");
  await page.getByLabel("Número do pedido").fill(orderNumber);
  await page.getByLabel("Telefone").fill("(11) 98765-0001");
  await page.getByRole("button", { name: "Consultar" }).click();
  await expect(page).toHaveURL(/\/pedido\//);
  const trackingUrl = page.url();

  const admin = await (await browser.newContext()).newPage();
  await adminLogin(admin);
  await admin.goto("/admin/pedidos");
  await admin.getByRole("link", { name: `#${orderNumber}` }).click();
  await admin.getByRole("button", { name: "Avançar para: Pedido confirmado" }).click();
  await expect(admin.getByText("Status atualizado.")).toBeVisible();

  await page.goto(trackingUrl);
  await expect(page.locator("ol[aria-label='Andamento do pedido']")).toContainText("Pedido confirmado");
  await expect(page.getByText("(etapa atual)")).toHaveCount(1);
});

test("valores enviados pelo navegador são ignorados: servidor recalcula preço", async ({ request }) => {
  // tenta comprar com produto inexistente e quantidade inválida
  const res = await request.post("/api/cart/quote", {
    headers: { origin: "http://localhost:3100" },
    data: { items: [{ productId: "00000000-0000-4000-8000-000000000000", quantity: 1 }] },
  });
  const body = await res.json();
  expect(body.quote.lines[0].ok).toBe(false);
  const bad = await request.post("/api/orders", { headers: { origin: "http://localhost:3100" }, data: { items: [{ productId: "x", quantity: -1 }] } });
  expect(bad.status()).toBe(422);
  const csrf = await request.post("/api/orders", { headers: { origin: "https://site-malicioso.example" }, data: {} });
  expect(csrf.status()).toBe(403);
});
