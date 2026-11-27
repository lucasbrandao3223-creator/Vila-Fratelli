import { expect, test } from "@playwright/test";
import { adminLogin } from "./helpers";

test("painel exige login e bloqueia clientes", async ({ page }) => {
  await page.goto("/admin/pedidos");
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.getByLabel("E-mail").fill("ninguem@teste.local");
  await page.getByLabel("Senha").fill("senha-errada-123");
  await page.getByRole("button", { name: "Entrar no painel" }).click();
  await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();
  await expect(page.getByLabel("E-mail")).toHaveValue("ninguem@teste.local");
});

test("alterar preço no painel reflete no cardápio", async ({ page }) => {
  await adminLogin(page);
  await page.goto("/admin/produtos?q=limonada");
  await page.getByRole("link", { name: "Limonada 500 ml" }).click();
  await page.getByLabel(/^Preço/).fill("13,50");
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(page.getByText("Produto salvo.")).toBeVisible();
  await page.goto("/cardapio/limonada");
  await expect(page.getByText("R$ 13,50").first()).toBeVisible();
});

test("cupom: validação de formulário e criação", async ({ page }) => {
  await adminLogin(page);
  await page.goto("/admin/cupons");
  const form = page.locator("form").filter({ has: page.getByRole("button", { name: "Criar cupom" }) });
  await form.locator("input[name=code]").fill("x");
  await form.getByRole("button", { name: "Criar cupom" }).click();
  await expect(page.getByText(/Use 3 a 30 letras/).first()).toBeVisible();
  await form.locator("input[name=code]").fill("FRETEGRATIS");
  await form.locator("select[name=discountType]").selectOption("free_delivery");
  await form.getByRole("button", { name: "Criar cupom" }).click();
  await expect(page.getByText("Cupom salvo.")).toBeVisible();
  await expect(page.getByText("FRETEGRATIS", { exact: true })).toBeVisible();
});

test("pausar pedidos fecha o checkout", async ({ page, browser }) => {
  await adminLogin(page);
  await page.getByRole("button", { name: "Pausar pedidos" }).click();
  await expect(page.getByText("Pedidos pausados")).toBeVisible();
  const c = await (await browser.newContext()).newPage();
  await c.goto("/cardapio");
  await expect(c.getByText("No momento não estamos recebendo pedidos.")).toBeVisible();
  await page.getByRole("button", { name: "Retomar pedidos" }).click();
  await expect(page.getByText("Recebendo pedidos")).toBeVisible();
});
