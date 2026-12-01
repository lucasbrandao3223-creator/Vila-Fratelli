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
