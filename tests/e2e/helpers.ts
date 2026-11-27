import { expect, type Page } from "@playwright/test";
import { E2E_ADMIN } from "./global-setup";

export async function adminLogin(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("E-mail").fill(E2E_ADMIN.email);
  await page.getByLabel("Senha").fill(E2E_ADMIN.password);
  await page.getByRole("button", { name: "Entrar no painel" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

/** Adiciona uma pizza grande pelo personalizador. */
export async function addPizza(page: Page, slug: string, opts: { half?: string; crust?: string } = {}) {
  await page.goto(`/cardapio/${slug}`);
  await page.getByText("Grande", { exact: true }).click();
  if (opts.half) {
    await page.getByRole("radio", { name: "Meio a meio" }).click();
    await page.getByText(opts.half, { exact: true }).click();
  }
  if (opts.crust) await page.getByText(opts.crust, { exact: true }).click();
  await page.locator("aside").getByRole("button", { name: "Adicionar ao carrinho" }).click();
  await expect(page.getByText(/adicionado ao carrinho/)).toBeVisible();
}
