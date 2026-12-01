import { expect, test } from "@playwright/test";
import { adminLogin } from "./helpers";

// Roda por último: troca o cardápio de exemplo pelo cardápio real.
test.describe.configure({ mode: "serial" });

test("importa o cardápio real pelo painel e faz um pedido com ele", async ({ page, browser }) => {
  const admin = await (await browser.newContext()).newPage();
  await adminLogin(admin);
  await admin.goto("/admin/produtos");
  const panel = admin.locator("section", { hasText: "Importar o cardápio real da Vila Fratelli" });
  await panel.getByRole("button", { name: "Importar cardápio real" }).click();
  await expect(admin.getByText("Marque a caixa confirmando")).toBeVisible(); // exige confirmação
  await panel.getByLabel(/Entendo que o cardápio atual/).check();
  await panel.getByRole("button", { name: "Importar cardápio real" }).click();
  await expect(admin.getByText(/Cardápio importado: 278 produtos em 17 categorias/)).toBeVisible({ timeout: 60_000 });
  await admin.reload();
  await expect(admin.getByText("Importar o cardápio real da Vila Fratelli")).toHaveCount(0); // não oferece de novo

  // cardápio público
  await page.goto("/cardapio");
  await expect(page.getByText("Site em fase de testes")).toHaveCount(0);
  for (const c of ["Pizzas Doces", "Porções", "Lanches", "Cervejas"]) await expect(page.getByRole("tab", { name: c })).toBeVisible();

  // pizza Calabresa Grande + borda Catupiry Original: 95,50 + 23,00
  await page.goto("/cardapio/calabresa");
  for (const t of ["Broto", "Média", "Grande", "Família"]) await expect(page.getByText(t, { exact: true }).first()).toBeVisible();
  await page.getByText("Grande", { exact: true }).click();
  await page.getByText("Catupiry Original", { exact: true }).click();
  await expect(page.locator("aside")).toContainText("R$ 118,50");
  await page.locator("aside").getByRole("button", { name: "Adicionar ao carrinho" }).click();
  await expect(page.getByText(/adicionado ao carrinho/)).toBeVisible();

  // porção com escolha obrigatória: o cartão leva à tela do produto
  await page.goto("/cardapio");
  await page.getByRole("tab", { name: "Porções" }).click();
  await page.getByRole("button", { name: "Personalizar Fritas", exact: true }).click();
  await expect(page).toHaveURL(/\/cardapio\/fritas/);
  await page.getByText("Porção inteira", { exact: false }).click();
  await expect(page.locator("aside")).toContainText("R$ 34,90");
  await page.locator("aside").getByRole("button", { name: "Adicionar ao carrinho" }).click();
  await expect(page.getByText(/adicionado ao carrinho/)).toBeVisible();

  await page.goto("/carrinho");
  await expect(page.getByRole("complementary", { name: "Resumo do pedido" })).toContainText("R$ 153,40");
  await expect(page.getByText("Venda de bebidas alcoólicas proibida para menores de 18 anos.").first()).toBeVisible();

  // dados da loja vieram junto
  await page.goto("/contato");
  await expect(page.getByText("Avenida Santana", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("(19) 99213-2183").first()).toBeVisible();
});

test("agendamento pelo ajuste recomendado + bebida alcoólica exige confirmar 18 anos", async ({ page, browser }) => {
  // o cardápio real abre 18h–23h59: com o ajuste, fora do horário o cliente agenda em vez de não conseguir pedir
  const admin = await (await browser.newContext()).newPage();
  await adminLogin(admin);
  await admin.goto("/admin");
  const panel = admin.locator("section", { hasText: "Ajustes recomendados" });
  for (const box of await panel.getByRole("checkbox").all()) if (await box.isEnabled()) await box.uncheck();
  await panel.getByLabel("Aceitar pedidos agendados").check();
  await panel.getByRole("button", { name: "Aplicar ajustes selecionados" }).click();
  await expect(admin.getByText(/Ajustes aplicados: Aceitar pedidos agendados/)).toBeVisible();

  await page.goto("/cardapio");
  await page.getByRole("tab", { name: "Cervejas" }).click();
  await page.getByRole("button", { name: "Adicionar Heineken ao carrinho", exact: true }).click();
  await page.goto("/carrinho");
  const pickup = page.getByRole("radio", { name: "Retirada" });
  if (await pickup.count()) await pickup.click();
  await page.getByRole("link", { name: "Finalizar pedido" }).click();
  await page.getByLabel("Nome completo").fill("Cliente Maior");
  await page.getByLabel("Telefone / WhatsApp").fill("11987650222");
  await page.getByRole("radio", { name: /Dinheiro/ }).check();
  await page.getByRole("button", { name: /Confirmar pedido/ }).click();
  await expect(page.getByText("Confirme que você tem 18 anos ou mais.").first()).toBeVisible();
  await page.getByLabel("Confirmo que tenho 18 anos ou mais").check();
  await page.getByRole("button", { name: /Confirmar pedido/ }).click();
  await expect(page).toHaveURL(/\/pedido\//);

  // o servidor também exige (não dá para pular pelo navegador)
  const res = await page.request.post("/api/orders", {
    headers: { origin: new URL(page.url()).origin, "content-type": "application/json" },
    data: { idempotencyKey: "teste-sem-idade-000001", items: [], customer: { name: "X Y Z", phone: "11987650223" }, fulfillment: "pickup", paymentMethod: "cash" },
  });
  expect(res.status()).toBeGreaterThanOrEqual(400);
});

test("buscador de CEP: digita o CEP ou acha pela rua, e o bairro/taxa vêm sozinhos", async ({ page }) => {
  // respostas simuladas do ViaCEP (o teste não depende da internet)
  await page.route("https://viacep.com.br/ws/13184210/json/", (r) => r.fulfill({ json: { cep: "13184-210", logradouro: "Avenida Santana", bairro: "Jardim Teste Amanda", localidade: "Hortolândia", uf: "SP" } }));
  await page.route("https://viacep.com.br/ws/99999999/json/", (r) => r.fulfill({ json: { erro: "true" } }));
  await page.route(/viacep\.com\.br\/ws\/SP\/.+\/rosolem\/json/i, (r) => r.fulfill({ json: [{ cep: "13183-001", logradouro: "Rua do Teste Rosolém", bairro: "Rosolém Teste", localidade: "Hortolândia", uf: "SP" }] }));

  await page.goto("/cardapio");
  await page.getByRole("tab", { name: "Refrigerantes e Água" }).click();
  await page.getByRole("button", { name: /^Adicionar .* ao carrinho$/ }).first().click();
  await page.goto("/checkout");
  await page.getByRole("radio", { name: /Entrega/ }).first().click();

  const cep = page.getByLabel("CEP");
  await cep.fill("99999999");
  await expect(page.getByText(/CEP não encontrado/)).toBeVisible();
  await cep.fill("13184210");
  await expect(cep).toHaveValue("13184-210"); // máscara
  await expect(page.getByLabel("Rua / avenida")).toHaveValue("Avenida Santana");
  await expect(page.getByText("Taxa de entrega: R$ 5,00 · 30–45 min")).toBeVisible();
  await expect(page.getByLabel("Número")).toBeFocused();

  await page.getByRole("button", { name: "Não sei meu CEP" }).click();
  await page.getByLabel(/Nome da rua em/).fill("rosolem");
  await page.getByRole("button", { name: "Buscar" }).click();
  await page.getByRole("button", { name: /Rua do Teste Rosolém/ }).click();
  await expect(cep).toHaveValue("13183-001");
  await expect(page.getByLabel("Rua / avenida")).toHaveValue("Rua do Teste Rosolém");
  await expect(page.getByText("Taxa de entrega: R$ 15,00 · 40–60 min")).toBeVisible();
});

test("Google: títulos com a cidade, dados estruturados e perguntas frequentes", async ({ page }) => {
  await page.goto("/cardapio/calabresa");
  await expect(page).toHaveTitle(/Pizza Calabresa em Hortolândia/);
  await page.goto("/");
  const home = await page.locator('script[type="application/ld+json"]').allTextContents();
  const restaurant = JSON.parse(home.find((t) => t.includes('"Restaurant"'))!);
  expect(restaurant.address.addressLocality).toBe("Hortolândia");
  expect(restaurant.geo.latitude).toBeLessThan(-22);
  expect(restaurant.priceRange).toMatch(/^R\$ \d+–R\$ \d+$/);
  expect(restaurant.paymentAccepted).toContain("Pix");

  await page.goto("/entrega");
  await expect(page.getByRole("heading", { name: "Perguntas frequentes" })).toBeVisible();
  await page.getByText("Qual o horário de funcionamento?").click();
  await expect(page.getByText(/Todos os dias: 18:00–23:59/)).toBeVisible();
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(ld.some((t) => t.includes('"FAQPage"'))).toBe(true);
});

test("avisar cliente no WhatsApp com a mensagem da etapa", async ({ browser }) => {
  const admin = await (await browser.newContext()).newPage();
  await adminLogin(admin);
  await admin.goto("/admin/pedidos?status=todos");
  await admin.locator('tbody tr a[href^="/admin/pedidos/"]').first().click();
  const link = admin.getByRole("link", { name: /Avisar no WhatsApp/ });
  const href = decodeURIComponent((await link.getAttribute("href"))!);
  expect(href).toMatch(/wa\.me\/55\d+/);
  expect(href).toMatch(/Olá, .+! Aqui é da Vila Fratelli/);
  expect(href).toContain("/pedido/");
});
