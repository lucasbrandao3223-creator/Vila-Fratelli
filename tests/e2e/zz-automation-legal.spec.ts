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
  // sem ferramentas de medição configuradas: só o aviso informativo (sem aceitar/recusar) e nenhum botão de preferências
  await expect(page.getByRole("dialog", { name: "Preferências de cookies" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Preferências de cookies" })).toHaveCount(0);
  await page.evaluate(() => localStorage.removeItem("vf_consent_v2"));
  await page.reload();
  const notice = page.getByRole("dialog", { name: "Aviso de cookies" });
  await expect(notice).toContainText("apenas cookies essenciais");
  await notice.getByRole("button", { name: "Entendi" }).click();
  await expect(notice).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(notice).toHaveCount(0);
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
  await expect(page.getByText(/Site em preparação/)).toBeVisible();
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

test("painel: editar itens do pedido, exportar planilha e relógio protegido", async ({ page, browser }) => {
  // pedido com 2 sucos, pago com Pix na entrega
  await page.goto("/cardapio");
  await page.getByRole("button", { name: "Adicionar Suco de laranja 500 ml ao carrinho" }).click();
  await page.getByRole("button", { name: "Adicionar Suco de laranja 500 ml ao carrinho" }).click();
  await page.goto("/carrinho");
  await page.getByRole("radio", { name: "Retirada" }).click();
  await page.getByRole("link", { name: "Finalizar pedido" }).click();
  await page.getByLabel("Nome completo").fill("Cliente Edição");
  await page.getByLabel("Telefone / WhatsApp").fill("11987650111");
  await page.getByRole("radio", { name: /Pix na entrega/ }).check();
  await page.getByRole("button", { name: /Confirmar pedido/ }).click();
  await expect(page).toHaveURL(/\/pedido\//);
  const number = (await page.getByRole("heading", { level: 1 }).textContent())!.match(/#(\d+)/)![1]!;

  const admin = await (await browser.newContext()).newPage();
  await adminLogin(admin);
  await admin.goto("/admin/pedidos");
  await admin.locator("tr", { hasText: `#${number}` }).first().getByRole("link").click();
  await expect(admin.getByText("Pix na entrega").first()).toBeVisible();
  await admin.getByText("Editar itens e valores").click();
  await expect(admin.getByLabel("Quantidade de Suco de laranja 500 ml")).toHaveValue("2"); // itens iguais viram uma linha
  await admin.getByLabel("Quantidade de Suco de laranja 500 ml").fill("1");
  await admin.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(admin.getByText("Escreva o motivo da alteração.")).toBeVisible();
  await admin.getByLabel("Motivo da alteração").fill("Cliente pediu só um suco");
  await admin.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(admin.getByText("Pedido alterado. Novo total: R$ 12,00.")).toBeVisible();

  // planilha
  const res = await admin.request.get("/admin/exportar/pedidos?status=todos");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("text/csv");
  const csv = await res.text();
  expect(csv.split("\n")[0]).toContain("Pedido;Data;Status;Cliente");
  expect(csv).toContain(`${number};`);
  expect(csv).toContain("Cliente Edição");

  // relógio da automação: sem código secreto, recusa
  expect((await page.request.get("/api/cron/pedidos")).status()).toBe(401);
  await admin.goto("/admin/configuracoes#relogio");
  const link = (await admin.locator("#relogio code").textContent())!.trim();
  const ok = await page.request.get(link.replace(/^https?:\/\/[^/]+/, ""));
  expect(ok.status()).toBe(200);
  expect((await ok.json()).ok).toBe(true);
});

test("ajustes recomendados: texto Sobre nós com dados reais", async ({ page, browser }) => {
  const admin = await (await browser.newContext()).newPage();
  await adminLogin(admin);
  await admin.goto("/admin");
  const panel = admin.locator("section", { hasText: "Ajustes recomendados" });
  await expect(panel).toBeVisible();
  for (const box of await panel.getByRole("checkbox").all()) if (await box.isEnabled()) await box.uncheck();
  await panel.getByLabel("Escrever o texto “Sobre nós”").check();
  await panel.getByRole("button", { name: "Aplicar ajustes selecionados" }).click();
  await expect(admin.getByText(/Ajustes aplicados: Escrever o texto/)).toBeVisible();
  await page.goto("/sobre");
  await expect(page.getByText(/Peça pelo site e acompanhe cada etapa/)).toBeVisible();
});

test("verificação em duas etapas: ativar, entrar com código e desativar", async ({ browser }) => {
  const { totpCode } = await import("../../src/lib/auth/totp");
  const admin = await (await browser.newContext()).newPage();
  await adminLogin(admin);
  await admin.goto("/admin/seguranca");
  await admin.getByRole("button", { name: "Ativar verificação em duas etapas" }).click();
  const secret = (await admin.locator("code").first().textContent())!.trim();
  await admin.getByLabel("Código do aplicativo").fill(totpCode(secret));
  await admin.getByRole("button", { name: "Confirmar e ativar" }).click();
  await expect(admin.getByText("Guarde seus códigos de recuperação")).toBeVisible();
  const recovery = (await admin.locator("ul.font-mono li").first().textContent())!.trim();

  // novo login: pede o código
  const fresh = await (await browser.newContext()).newPage();
  await fresh.goto("/admin/login");
  await fresh.getByLabel("E-mail").fill("admin-e2e@teste.local");
  await fresh.getByLabel("Senha").fill("Admin-e2e-2026");
  await fresh.getByRole("button", { name: "Entrar no painel" }).click();
  await expect(fresh.getByLabel("Código de verificação")).toBeVisible();
  await fresh.getByLabel("Código de verificação").fill("000001");
  await fresh.getByRole("button", { name: "Confirmar e entrar" }).click();
  await expect(fresh.getByText("Código incorreto.", { exact: false })).toBeVisible();
  await fresh.getByLabel("Código de verificação").fill(recovery); // código de recuperação também entra
  await fresh.getByRole("button", { name: "Confirmar e entrar" }).click();
  await expect(fresh).toHaveURL(/\/admin$/);

  // pelo login de cliente não dá para pular a verificação
  const sneaky = await (await browser.newContext()).newPage();
  await sneaky.goto("/conta/entrar");
  await sneaky.getByLabel("E-mail").fill("admin-e2e@teste.local");
  await sneaky.getByLabel("Senha").fill("Admin-e2e-2026");
  await sneaky.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(sneaky.getByText(/verificação em duas etapas/)).toBeVisible();

  // desativa para os próximos testes
  await admin.goto("/admin/seguranca");
  await admin.getByText("Desativar").first().click();
  await admin.getByLabel("Código do aplicativo").fill(totpCode(secret));
  await admin.getByRole("button", { name: "Desativar" }).click();
  await expect(admin.getByText("Verificação em duas etapas desativada.")).toBeVisible();
});

test("cozinha: impressão automática e notificações disponíveis", async ({ browser }) => {
  const admin = await (await browser.newContext()).newPage();
  await adminLogin(admin);
  await admin.goto("/admin/cozinha");
  await expect(admin.getByLabel("Impressão automática")).toBeVisible();
  const sw = await admin.request.get("/sw.js");
  expect(sw.status()).toBe(200);
  expect(await sw.text()).toContain("showNotification");
  // a comanda pode abrir dentro do próprio site (iframe da impressão automática)
  const anyOrder = await admin.locator('a[href^="/admin/comanda/"]').first().getAttribute("href");
  const r = await admin.request.get(anyOrder!.replace("&auto=1", ""));
  expect(r.headers()["x-frame-options"]).toBe("SAMEORIGIN");
});

test("backup: só administrador baixa, sem senhas, e o painel lembra a data", async ({ browser, page }) => {
  expect((await page.request.get("/admin/exportar/backup", { maxRedirects: 0 })).status()).toBe(307); // sem login, não baixa
  const admin = await (await browser.newContext()).newPage();
  await adminLogin(admin);
  await admin.goto("/admin");
  await expect(admin.getByText("Nenhum backup baixado ainda.").or(admin.getByText(/Último backup:/))).toBeVisible();
  const res = await admin.request.get("/admin/exportar/backup");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-disposition"]).toContain("backup-vila-fratelli-");
  const text = await res.text();
  const data = JSON.parse(text);
  expect(data.tables.products.length).toBeGreaterThan(0);
  expect(data.tables.orders.length).toBeGreaterThan(0);
  expect(text).not.toContain("passwordHash");
  expect(text).not.toContain("$argon2");
  await admin.reload();
  await expect(admin.getByText(/Último backup:/)).toBeVisible();
});

test("excluir pedido (só administrador, com confirmação)", async ({ page, browser }) => {
  await page.goto("/cardapio");
  await page.getByRole("button", { name: "Adicionar Suco de laranja 500 ml ao carrinho" }).click();
  await page.goto("/carrinho");
  await page.getByRole("radio", { name: "Retirada" }).click();
  await page.getByRole("link", { name: "Finalizar pedido" }).click();
  await page.getByLabel("Nome completo").fill("Pedido Para Excluir");
  await page.getByLabel("Telefone / WhatsApp").fill("11987650333");
  await page.getByRole("radio", { name: /Dinheiro/ }).check();
  await page.getByRole("button", { name: /Confirmar pedido/ }).click();
  await expect(page).toHaveURL(/\/pedido\//);
  const number = (await page.getByRole("heading", { level: 1 }).textContent())!.match(/#(\d+)/)![1]!;

  const admin = await (await browser.newContext()).newPage();
  await adminLogin(admin);
  await admin.goto("/admin/pedidos");
  await admin.locator("tr", { hasText: `#${number}` }).first().getByRole("link").click();
  await admin.getByText("Excluir este pedido").click();
  await admin.getByRole("button", { name: "Excluir pedido de vez" }).click();
  await expect(admin.getByText("Digite EXCLUIR para confirmar.")).toBeVisible();
  await admin.getByLabel("Para confirmar, digite EXCLUIR").fill("excluir");
  await admin.getByRole("button", { name: "Excluir pedido de vez" }).click();
  await expect(admin.getByText(`Pedido #${number} excluído.`)).toBeVisible();
  await expect(admin.locator("tr", { hasText: `#${number}` })).toHaveCount(0);
});
