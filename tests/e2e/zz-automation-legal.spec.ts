import { expect, test } from "@playwright/test";
import { adminLogin } from "./helpers";

// Roda por último (nome "zz-"): muda configurações globais.
test.describe.configure({ mode: "serial" });

test("automação: pedido é confirmado e entra em preparo sozinho", async ({ page, browser }) => {
  const admin = await (await browser.newContext()).newPage();
  await adminLogin(admin);
  await admin.goto("/admin/configuracoes#automacao");
  const panel = admin.locator("#automacao");
  await panel.getByLabel("Avançar os pedidos automaticamente").check();
  await panel.getByLabel("Confirmar o pedido após (min)").fill("0");
  await panel.getByLabel("Começar o preparo após (min)").fill("0");
  await panel.getByRole("button", { name: "Salvar" }).click();
  await expect(admin.getByText("Configurações salvas.")).toBeVisible();

  await page.goto("/cardapio");
  await page.getByRole("button", { name: "Adicionar Suco de laranja 500 ml ao carrinho" }).click();
  await page.goto("/carrinho");
  await page.getByRole("radio", { name: "Retirada" }).click();
  await page.getByRole("link", { name: "Finalizar pedido" }).click();
  await page.getByLabel("Nome completo").fill("Cliente Automação");
  await page.getByLabel("Telefone / WhatsApp").fill("11987650077");
  await page.getByRole("radio", { name: /Dinheiro/ }).check();
  await page.getByRole("button", { name: /Confirmar pedido/ }).click();
  await expect(page).toHaveURL(/\/pedido\//);
  // Já chega confirmado e em preparo, sem ninguém mexer no painel
  await expect(page.locator("ol[aria-label='Andamento do pedido']")).toContainText("Em preparação");
  const number = (await page.getByRole("heading", { level: 1 }).textContent())!.match(/#(\d+)/)![1]!;

  await admin.goto("/admin/pedidos");
  await admin.getByRole("link", { name: `#${number}` }).first().click();
  await expect(admin.getByText("Automático").first()).toBeVisible();
  await expect(admin.getByText(/vai para .*Pronto para retirada/)).toBeVisible();

  // volta ao estado manual para não afetar outros testes
  await admin.goto("/admin/configuracoes#automacao");
  await admin.locator("#automacao").getByLabel("Avançar os pedidos automaticamente").uncheck();
  await admin.locator("#automacao").getByRole("button", { name: "Salvar" }).click();
  await expect(admin.getByText("Configurações salvas.")).toBeVisible();
});

test("avaliação: convite para avaliar no Google aparece para qualquer nota", async ({ page, browser }) => {
  const admin = await (await browser.newContext()).newPage();
  await adminLogin(admin);
  await admin.goto("/admin/configuracoes#avaliacoes-google");
  await admin.getByLabel("Link para avaliar no Google").fill("https://g.page/r/exemplo-teste/review");
  await admin.locator("#avaliacoes-google").getByRole("button", { name: "Salvar" }).click();
  await expect(admin.getByText("Configurações salvas.")).toBeVisible();

  // pedido da automação: marca como entregue e avalia com nota baixa
  await admin.goto("/admin/pedidos?status=todos");
  await admin.locator("tr", { hasText: "Cliente Automação" }).first().getByRole("link").click();
  await admin.getByText("Outras ações").click();
  await admin.getByLabel("Status", { exact: true }).selectOption("delivered");
  await admin.getByRole("button", { name: "Definir status" }).click();
  await expect(admin.getByText("Status atualizado.")).toBeVisible();
  await expect(admin.getByText(/já foi finalizado/)).toBeVisible();

  await page.goto("/acompanhar");
  const number = (await admin.getByRole("heading", { level: 1 }).textContent())!.match(/#(\d+)/)![1]!;
  await page.getByLabel("Número do pedido").fill(number);
  await page.getByLabel("Telefone").fill("(11) 98765-0077");
  await page.getByRole("button", { name: "Consultar" }).click();
  await page.getByRole("radio", { name: "2 estrelas" }).click();
  await page.getByLabel("Comentário").fill("Demorou um pouco.");
  await page.getByRole("button", { name: "Enviar avaliação" }).click();
  await expect(page.getByRole("heading", { name: "Sua avaliação" })).toBeVisible();
  const google = page.getByRole("link", { name: /Avaliar no Google/ });
  await expect(google).toHaveAttribute("href", "https://g.page/r/exemplo-teste/review");
  await expect(google).toHaveAttribute("target", "_blank");
});

test("páginas legais e rodapé", async ({ page }) => {
  for (const [path, title] of [
    ["/termos", "Termos de uso"],
    ["/privacidade", "Política de privacidade"],
    ["/cookies", "Política de cookies"],
    ["/reembolso", "Trocas, cancelamentos e reembolsos"],
    ["/acessibilidade", "Acessibilidade"],
  ] as const) {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page.getByText(/Última atualização/)).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Políticas" }).getByRole("link", { name: title })).toBeVisible();
  }
  // sem ferramentas de medição configuradas, não há aviso nem botão de cookies
  await expect(page.getByRole("dialog", { name: "Preferências de cookies" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Preferências de cookies" })).toHaveCount(0);
});

test("aviso de cookies: recusar, personalizar e mudar de ideia", async ({ page, browser }) => {
  const admin = await (await browser.newContext()).newPage();
  await adminLogin(admin);
  await admin.goto("/admin/configuracoes#integracoes");
  await admin.getByLabel("Google Analytics 4").fill("G-TESTE1234");
  await admin.locator("#integracoes").getByRole("button", { name: "Salvar" }).click();
  await expect(admin.getByText("Configurações salvas.")).toBeVisible();

  await page.goto("/");
  const banner = page.getByRole("dialog", { name: "Preferências de cookies" });
  await expect(banner).toBeVisible();
  await expect(banner.getByRole("button", { name: "Recusar" })).toBeVisible();
  await banner.getByRole("button", { name: "Recusar" }).click();
  await expect(banner).toHaveCount(0);
  await page.reload();
  await expect(banner).toHaveCount(0);
  expect(await page.locator('script[src*="googletagmanager"]').count()).toBe(0);

  await page.getByRole("button", { name: "Preferências de cookies" }).click();
  await expect(banner).toBeVisible();
  await banner.getByLabel("Medição").check();
  await banner.getByRole("button", { name: "Salvar escolhas" }).click();
  await expect(banner).toHaveCount(0);
  await expect(page.locator('script[src*="googletagmanager.com/gtag/js?id=G-TESTE1234"]')).toHaveCount(1);

  await admin.goto("/admin/configuracoes#integracoes");
  await admin.getByLabel("Google Analytics 4").fill("");
  await admin.locator("#integracoes").getByRole("button", { name: "Salvar" }).click();
  await expect(admin.getByText("Configurações salvas.")).toBeVisible();
});
