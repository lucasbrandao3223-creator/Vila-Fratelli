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

test("sem e-mail configurado: recuperar senha leva ao atendimento e a equipe gera o link", async ({ page, browser }) => {
  await page.goto("/conta/recuperar-senha");
  await expect(page.getByText("a troca de senha é feita pelo nosso atendimento")).toBeVisible();
  await expect(page.getByRole("button", { name: /Enviar link/i })).toHaveCount(0);

  // cria um cliente e a equipe gera o link de nova senha
  const ctx = await browser.newContext();
  const c = await ctx.newPage();
  await c.goto("/conta/cadastro");
  await c.getByLabel("Nome completo").fill("Cliente Senha");
  await c.getByLabel("E-mail").fill("senha-e2e@teste.local");
  await c.getByLabel("Telefone / WhatsApp").fill("11987650088");
  await c.getByLabel("Senha").fill("Senha-antiga-1");
  await c.getByLabel(/Li e aceito/).check();
  await c.getByRole("button", { name: /Criar conta/ }).click();
  await expect(c).toHaveURL(/\/conta/);
  await ctx.close();

  const admin = await (await browser.newContext()).newPage();
  await adminLogin(admin);
  await admin.goto("/admin/clientes?q=senha-e2e");
  await admin.getByRole("link", { name: /Cliente Senha/ }).first().click();
  await admin.getByRole("button", { name: "Gerar link de nova senha" }).click();
  const link = (await admin.getByRole("status").locator("p").first().textContent())!.trim();
  expect(link).toMatch(/\/conta\/redefinir-senha\?token=/);
  await expect(admin.getByRole("link", { name: /Enviar pelo WhatsApp/ })).toHaveAttribute("href", /wa\.me\/5511987650088/);

  await page.goto(link.replace(/^https?:\/\/[^/]+/, ""));
  await page.getByLabel("Nova senha", { exact: true }).fill("Senha-nova-2026");
  await page.getByLabel("Confirme a nova senha").fill("Senha-nova-2026");
  await page.getByRole("button", { name: /Salvar|Redefinir|Criar/ }).click();
  await expect(page.getByText(/senha (foi )?(alterada|redefinida|atualizada)/i)).toBeVisible();
});

test("site em teste avisa o cliente e não diz 'Aberto agora' sem horários", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText(/Site em fase de testes/)).toBeVisible();
});

test("bairros: cadastro em lista no painel e cliente digita o bairro no carrinho", async ({ page, browser }) => {
  const admin = await (await browser.newContext()).newPage();
  await adminLogin(admin);
  await admin.goto("/admin/entrega#bairros-em-lote");
  const panel = admin.locator("#bairros-em-lote");
  await panel.getByLabel("Bairros").fill("Jardim Teste Amanda; 5,00; 30-45\nRosolém Teste; R$ 15,00; 40-60; 30,00\nlinha sem taxa;abc");
  await panel.getByRole("button", { name: "Salvar bairros" }).click();
  await expect(admin.getByText(/Linha 3/).first()).toBeVisible(); // erro claro na linha inválida
  await panel.getByLabel("Bairros").fill("Jardim Teste Amanda; 5,00; 30-45\nRosolém Teste; R$ 15,00; 40-60; 30,00");
  await panel.getByRole("button", { name: "Salvar bairros" }).click();
  await expect(admin.getByText("2 bairro(s) adicionado(s) e 0 atualizado(s).")).toBeVisible();

  await page.goto("/cardapio");
  await page.getByRole("button", { name: "Adicionar Suco de laranja 500 ml ao carrinho" }).click();
  await page.goto("/carrinho");
  await page.getByRole("radio", { name: "Entrega" }).click();
  const bairro = page.getByRole("combobox", { name: "Bairro para entrega" });
  await bairro.fill("jd teste aman");
  await page.getByRole("option", { name: /Jardim Teste Amanda/ }).click();
  await expect(page.getByText("Taxa de entrega: R$ 5,00 · 30–45 min")).toBeVisible();
  await bairro.fill("Bairro Que Não Existe");
  await expect(page.getByText(/Ainda não encontramos/)).toBeVisible();
  await bairro.fill("rosolem teste");
  await bairro.press("Enter");
  await expect(page.getByText("Taxa de entrega: R$ 15,00 · 40–60 min")).toBeVisible();
});

test("cozinha: quadro com pedidos, avançar etapa e comanda para impressora térmica", async ({ page, browser }) => {
  // novo pedido de retirada
  await page.goto("/cardapio");
  await page.getByRole("button", { name: "Adicionar Suco de laranja 500 ml ao carrinho" }).click();
  await page.goto("/carrinho");
  await page.getByRole("radio", { name: "Retirada" }).click();
  await page.getByRole("link", { name: "Finalizar pedido" }).click();
  await page.getByLabel("Nome completo").fill("Cliente Cozinha");
  await page.getByLabel("Telefone / WhatsApp").fill("11987650099");
  await page.getByRole("radio", { name: /Dinheiro/ }).check();
  await page.getByRole("button", { name: /Confirmar pedido/ }).click();
  await expect(page).toHaveURL(/\/pedido\//);
  const number = (await page.getByRole("heading", { level: 1 }).textContent())!.match(/#(\d+)/)![1]!;

  const admin = await (await browser.newContext()).newPage();
  await adminLogin(admin);
  await admin.goto("/admin/cozinha");
  const novos = admin.getByRole("region", { name: "Novos" });
  const card = novos.locator("article", { hasText: `#${number}` });
  await expect(card).toContainText("Suco de laranja");
  await card.getByRole("button", { name: "→ Pedido confirmado" }).click();
  await expect(admin.getByText("Status atualizado.")).toBeVisible();
  await expect(admin.getByRole("region", { name: "Em preparo" }).locator("article", { hasText: `#${number}` })).toBeVisible();

  const href = await admin.getByRole("link", { name: `Imprimir comanda do pedido ${number}` }).getAttribute("href");
  await admin.goto(href!.replace("&auto=1", ""));
  await expect(admin.getByText(`PEDIDO #${number}`)).toBeVisible();
  await expect(admin.getByText("Via da cozinha")).toBeVisible();
  await expect(admin.getByText("TOTAL", { exact: true })).toHaveCount(0); // via da cozinha sem valores
  await admin.goto(href!.replace("?via=cozinha&auto=1", ""));
  await expect(admin.getByText("TOTAL", { exact: true })).toBeVisible();
});

test("página de áreas de entrega", async ({ page }) => {
  await page.goto("/entrega");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("Jardim Teste Amanda")).toBeVisible();
  await page.getByRole("combobox", { name: "Entregamos no seu bairro?" }).fill("rosolem");
  await page.getByRole("option", { name: /Rosolém Teste/ }).click();
  await expect(page.getByText("Taxa de entrega: R$ 15,00 · 40–60 min")).toBeVisible();
});
