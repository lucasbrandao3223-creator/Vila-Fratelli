import { expect, test } from "@playwright/test";

test("cadastro, endereço, logout e login no celular", async ({ page }) => {
  const email = `cliente${Date.now()}@teste.local`;
  await page.goto("/conta/cadastro");
  await page.getByLabel(/Nome completo/).fill("Paula Mobile");
  await page.getByLabel(/E-mail/).fill(email);
  await page.getByLabel(/Telefone/).fill("21999990000");
  await page.getByLabel(/^Senha/).fill("senhaforte1");
  await page.getByLabel(/Li e aceito/).check();
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/conta$/);
  await expect(page.getByRole("heading", { name: "Olá, Paula!" })).toBeVisible();

  await page.goto("/conta/enderecos");
  await page.getByRole("combobox", { name: /^Bairro/ }).fill("exemplo a");
  await page.getByRole("option", { name: /Bairro Exemplo A/ }).click();
  await page.getByLabel(/^Rua/).fill("Rua do Teste");
  await page.getByLabel(/^Número/).fill("10");
  await page.getByRole("button", { name: "Salvar endereço" }).click();
  await expect(page.getByText("Rua do Teste, 10 · Bairro Exemplo A")).toBeVisible();

  // sem rolagem horizontal no celular
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  await page.getByRole("button", { name: "Sair" }).click();
  await page.goto("/conta");
  await expect(page).toHaveURL(/\/conta\/entrar/);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("senhaforte1");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/conta$/);
});

test("menu móvel e personalização com barra fixa", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Abrir menu" }).click();
  await page.getByRole("navigation", { name: "Menu móvel" }).getByRole("link", { name: "Cardápio" }).click();
  await expect(page).toHaveURL(/\/cardapio/);
  await page.goto("/cardapio/pepperoni");
  const bar = page.locator("div.fixed").filter({ has: page.getByRole("button", { name: /Adicionar/ }) });
  await expect(bar).toBeVisible();
  await bar.getByRole("button", { name: "Aumentar quantidade" }).click();
  await expect(bar).toContainText("R$ 125,80"); // 2 × R$ 62,90 (Grande)
});
