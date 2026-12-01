# Vila Fratelli Pizzaria — Plataforma de pedidos online

Site, cardápio, pedidos online, área do cliente, fidelidade e painel administrativo completo da **Vila Fratelli Pizzaria**.

> **Nenhuma informação da pizzaria foi inventada.** Endereço, telefone, WhatsApp, horários, bairros, taxas e textos institucionais começam vazios e são preenchidos no painel. O painel mostra um checklist do que falta. Os produtos e preços incluídos são **dados de demonstração** (opcionais, marcados no painel) para testar o fluxo.

---

## Sumário

1. [O que foi desenvolvido](#o-que-foi-desenvolvido)
2. [Tecnologias e arquitetura](#tecnologias-e-arquitetura)
3. [Como executar localmente](#como-executar-localmente)
4. [Banco de dados](#banco-de-dados)
5. [Acesso ao painel administrativo](#acesso-ao-painel-administrativo)
6. [Variáveis de ambiente e integrações](#variáveis-de-ambiente-e-integrações)
7. [Publicação (deploy)](#publicação-deploy)
   - [Assistente virtual com IA](#assistente-virtual-com-ia)
8. [Testes](#testes)
9. [Segurança e LGPD](#segurança-e-lgpd)
10. [Backups](#backups)
11. [Checklist antes de publicar](#checklist-antes-de-publicar)
12. [Limitações conhecidas](#limitações-conhecidas)

---

## O que foi desenvolvido

### Site público
- **Página inicial**: banner com foto, status aberto/fechado em tempo real, diferenciais, mais vendidos (calculados pelos pedidos reais; enquanto não há vendas, mostra os "destaques" marcados no painel), categorias, promoções vigentes, sobre, avaliações reais e chamada para pedido.
- **Cardápio** (`/cardapio`): busca com sugestões e navegação por teclado, filtro por categoria, filtro de preço, ordenação (popularidade, mais vendidos, novidades, menor/maior preço), filtro de promoções, filtros salvos na URL, skeleton de carregamento, estados vazios.
- **Página do produto e personalizador** (`/cardapio/[slug]`): tamanho, sabor inteiro ou **meio a meio** (regra de cobrança configurável: sabor mais caro ou média), borda recheada (preço por tamanho), adicionais com limite, remoção de ingredientes, observações, quantidade e **resumo completo antes de adicionar**. Combos com escolha de sabores por pizza. Barra fixa com total no celular.
- **Carrinho** (`/carrinho`): persiste no navegador (sobrevive a recarregar a página e sincroniza entre abas), editar personalização, alterar quantidade, remover com confirmação, cupom, taxa de entrega por bairro, descontos e total **calculados pelo servidor**.
- **Checkout** (`/checkout`): dados do cliente, entrega ou retirada, CEP com preenchimento automático (ViaCEP), endereço salvo, bairro atendido, agendamento em horários válidos, Pix / dinheiro (com troco) / cartão na entrega / pagamento online, cupom e pontos de fidelidade. Validação no cliente **e** no servidor. Proteção contra pedido duplicado (chave de idempotência).
- **Confirmação e acompanhamento** (`/pedido/[token]`): número do pedido, linha do tempo com atualização automática, QR Code e "Pix copia e cola" com o valor do pedido, botão "Enviar pedido pelo WhatsApp" com resumo completo, repetir pedido, avaliação após a entrega.
- **Acompanhar pedido** (`/acompanhar`): consulta por número + telefone.
- **Área do cliente** (`/conta`): cadastro, login, recuperação de senha, dados e preferências, endereços, histórico, pedidos favoritos, repetir pedido (repreçado com o cardápio atual), sabores favoritos, fidelidade (saldo, recompensas, histórico, vencimento), exportação de dados e exclusão de conta (LGPD). Pedido sem cadastro também é permitido.
- **Institucional**: Promoções, Sobre nós, Avaliações, Contato (canais, horários, bairros e taxas reais do banco), Política de privacidade, Termos de uso, 404 personalizada, página de erro, página de manutenção.
- **SEO**: títulos/descrições por página, URLs amigáveis, `sitemap.xml`, `robots.txt`, Open Graph, dados estruturados (`Restaurant`, `Menu`, `MenuItem`, `BreadcrumbList`, nota média das avaliações), manifest, imagens otimizadas (AVIF/WebP responsivo).
- **Analytics/Ads**: GA4, Google Tag Manager, Meta Pixel e verificação do Search Console configuráveis no painel; carregados **somente após consentimento** de cookies.
- Botão flutuante de WhatsApp, animações discretas (respeitam "reduzir movimento"), avisos de sucesso/erro, confirmações antes de ações importantes.

### Painel administrativo (`/admin`)
| Área | Recursos |
|---|---|
| Dashboard | faturamento, pedidos, ticket médio, pedidos em andamento, mais vendidos, gráfico diário, formas de pagamento, entrega × retirada, novos clientes; períodos hoje/7/30 dias/mês; checklist de configuração |
| Pedidos | lista com busca (nº, nome, telefone), filtros por status e período, atualização automática com aviso sonoro opcional; detalhe com itens, observações, troco, mapa, WhatsApp do cliente, avanço de status, cancelamento com motivo, confirmação de pagamento, histórico e impressão (comanda) |
| Produtos | cadastrar/editar/excluir, ativar/desativar, preços por tamanho, foto (upload otimizado), ingredientes, tempo de preparo, destaque/novidade, meio a meio, bordas/adicionais, combos |
| Categorias e opções | categorias, tamanhos (fatias, diâmetro, máx. de sabores), grupos de bordas/adicionais com preço por tamanho |
| Clientes | busca, histórico de compras, endereços, preferências, favoritos, pontos, bloqueio, crédito manual de pontos |
| Promoções | % ou valor fixo, por categoria/produto/todo o cardápio, dias da semana, validade, banner na home |
| Cupons | %, valor fixo ou frete grátis, validade, limite total e por cliente, mínimo, teto de desconto, primeira compra, exige login, restrição por categoria |
| Fidelidade | ativar, pontos por real, validade, mínimo, bônus de cadastro, recompensas (desconto ou entrega grátis) |
| Entrega e horários | bairros, taxas, pedido mínimo, prazos, ativar/desativar; horários (2 turnos/dia, cruza meia-noite); retirada; agendamento |
| Avaliações | moderação e resposta pública |
| Configurações | loja, logotipo, contatos, endereço, Pix, formas de pagamento, regra do meio a meio, integrações, SEO, dados legais, modo manutenção, publicação |
| Equipe | atendente / gerente / administrador, ativar/desativar, redefinir senha |
| Registros | log de ações administrativas e de notificações automáticas |

Botão **"Pausar pedidos"** sempre visível no topo do painel.

---

## Tecnologias e arquitetura

- **Next.js 16** (App Router, Server Components, Server Actions) + **React 19** + **TypeScript**
- **Tailwind CSS 4** com tokens de design próprios (creme/branco, vermelho "rosso", tinta marrom no lugar do preto)
- **PostgreSQL** + **Drizzle ORM** (consultas parametrizadas, migrações versionadas em `drizzle/`)
- Autenticação própria: sessões no banco (token aleatório no cookie httpOnly, apenas o hash SHA-256 no banco), senhas **Argon2id**
- **Zod** para validação, **sharp** para imagens, **qrcode** para o Pix, **nodemailer** para e-mail
- Testes: **Vitest** (regras de negócio) e **Playwright** (fluxos completos no navegador)

```
src/
  app/(site)/        páginas públicas e área do cliente
  app/admin/         painel (login, (panel)/..., actions/)
  app/api/           cotação, pedidos, status, webhook de pagamento, health
  components/        ui/ (base), site/, admin/
  lib/
    pricing/         motor de preços PURO (mesmo código no navegador e no servidor)
    services/        catálogo, pedidos, cupons, fidelidade, entrega, notificações, e-mail, uploads...
    auth/            sessões, permissões, rate limit, criptografia
    db/              schema Drizzle e conexão
    validation/      esquemas Zod
    payments/        Pix (BR Code) e Mercado Pago
scripts/             seeds, criação de admin, backup, preparo de imagens
drizzle/             migrações SQL
tests/unit, tests/e2e
```

**Regra de ouro dos preços:** o navegador só exibe valores. Na cotação e no checkout o servidor recalcula tudo (produto, tamanho, sabores, adicionais, promoções, cupom, taxa, pontos) a partir do banco. Valores negativos, quantidades inválidas e combinações inconsistentes são rejeitados.

---

## Como executar localmente

Requisitos: **Node.js 20.9+** (recomendado 22) e **PostgreSQL 14+**.

```bash
npm install
```

```bash
cp .env.example .env
```

Edite `.env` com `DATABASE_URL`, `SITE_URL`, `APP_SECRET` (gere com `openssl rand -hex 32`) e `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

```bash
npm run db:setup
```

Opcional — produtos/preços/bairros/cupom **de exemplo** para testar:

```bash
npm run db:seed:demo
```

```bash
npm run dev
```

Acesse http://localhost:3000 e o painel em http://localhost:3000/admin.

Sem SMTP configurado, os e-mails (ex.: link de recuperação de senha) aparecem no console do servidor em desenvolvimento.

---

## Banco de dados

O projeto funciona com qualquer PostgreSQL: local, Docker, **Supabase**, **Neon**, Railway, RDS etc.

| Comando | O que faz |
|---|---|
| `npm run db:migrate` | aplica as migrações (`drizzle/`) |
| `npm run db:seed` | configurações padrão, categorias, grupos de bordas/adicionais vazios e o 1º administrador. **Seguro para produção** e idempotente |
| `npm run db:seed:demo` | dados de demonstração (só roda se não houver produtos) |
| `npm run db:setup` | migrate + seed |
| `npm run db:generate` | gera nova migração após alterar `src/lib/db/schema.ts` |

**Supabase:** use a *connection string* do pooler em modo *session* (porta 5432) ou, em modo *transaction* (porta 6543), defina `DATABASE_PREPARE=false`. Defina `DATABASE_SSL=true`. As tabelas têm **RLS habilitado sem políticas públicas**: a chave anônima do Supabase não lê nenhum dado; o app usa o usuário dono das tabelas.

**Neon:** use a connection string com `?sslmode=require` e `DATABASE_SSL=true`.

---

## Acesso ao painel administrativo

- Endereço: **`/admin`** (login em `/admin/login`).
- O primeiro administrador é criado pelo `npm run db:seed` a partir de `ADMIN_EMAIL` e `ADMIN_PASSWORD` (mín. 10 caracteres). Depois de criado, **remova `ADMIN_PASSWORD` do ambiente**.
- Para criar/promover um administrador pelo terminal (a senha é digitada, não fica no histórico):

```bash
npm run admin:create -- "Nome Completo" email@dominio.com.br
```

- Demais pessoas da equipe são criadas em **Painel → Equipe**.

| Perfil | Acesso |
|---|---|
| Atendente | dashboard, pedidos, avaliações, pausar/retomar pedidos |
| Gerente | + produtos, categorias, clientes, promoções, cupons, fidelidade, entrega e horários |
| Administrador | tudo, incluindo configurações, equipe e registros |

Sessões da equipe expiram em 12 h; alterar perfil ou senha encerra as sessões ativas da pessoa.

---

## Variáveis de ambiente e integrações

Veja `.env.example` (comentado). **Segredos ficam somente em variáveis de ambiente**, nunca no banco ou no código.

### Obrigatórias
| Variável | Descrição |
|---|---|
| `DATABASE_URL` | conexão PostgreSQL |
| `SITE_URL` | URL pública, ex.: `https://www.vilafratelli.com.br` (usada em SEO, e-mails, webhooks e para ativar HSTS) — defina também **no build** |
| `APP_SECRET` | segredo aleatório longo |

### Integrações que dependem de credenciais externas
| Integração | Situação sem credencial | Como ativar |
|---|---|---|
| **WhatsApp (envio do pedido pelo cliente)** | ✅ funciona sem credencial (link `wa.me`) | só cadastrar o número em Configurações → Contato |
| **Pix (QR Code + copia e cola)** | ✅ funciona sem intermediário | cadastrar chave, nome e cidade do recebedor em Configurações → Pagamentos. O valor cai direto na conta; a confirmação do pagamento é feita no painel |
| **Pagamento online (Mercado Pago Checkout Pro)** | opção oculta no checkout | `MERCADOPAGO_ACCESS_TOKEN` e `MERCADOPAGO_WEBHOOK_SECRET`; cadastre o webhook `https://SEU_DOMINIO/api/payments/mercadopago/webhook` (evento *Pagamentos*) no painel do Mercado Pago; ative em Configurações → Pagamentos |
| **E-mail (recuperação de senha e confirmações)** | links só no console (dev) | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` (Resend, Brevo, SES, Gmail Workspace…) |
| **WhatsApp automático de status (API oficial)** | desativado | conta WhatsApp Business Platform na Meta: `WHATSAPP_CLOUD_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` e um **template aprovado** (padrão `pedido_status`, pt_BR, 3 variáveis: nome, nº do pedido, status). Ative em Configurações → Integrações |
| **Armazenamento de fotos em nuvem** | fotos gravadas em `./storage/uploads` (no seu servidor) ou **no próprio banco** (automático na Vercel) | Opcional: `STORAGE_DRIVER=s3` + `S3_*` (AWS S3, Cloudflare R2, Supabase Storage) para muitas fotos |
| **Google Analytics / Tag Manager / Meta Pixel / Search Console** | não carregados | IDs em Configurações → Integrações (públicos, não são segredos) |
| **Assistente virtual com IA (chat no site)** | chat oculto | `ANTHROPIC_API_KEY` (chave da API da Anthropic, com créditos). Liga/desliga e informações extras em Configurações → Assistente IA. Veja [Assistente virtual com IA](#assistente-virtual-com-ia) |

> ⚠️ A integração com o Mercado Pago e a API oficial do WhatsApp foram implementadas conforme a documentação dos provedores, mas **não puderam ser testadas com credenciais reais** neste ambiente. Teste em modo sandbox antes de ativar.

---

## Publicação (deploy)

### Opção A — Vercel + Supabase (mais simples, não precisa de servidor próprio)
1. **Banco (Supabase):** crie o projeto na região **South America (São Paulo)** e desmarque "Enable Data API". Crie as tabelas de um destes jeitos:
   - com Node.js: `DATABASE_URL=... npm run db:setup` (e opcionalmente `npm run db:seed:demo`);
   - sem Node.js: cole um arquivo SQL completo (gerado com `pg_dump --inserts` de um banco já migrado e com seed) no **SQL Editor** do Supabase e clique em **Run**.
2. **Fotos (Supabase Storage):** em **Storage**, crie um bucket **público** (ex.: `imagens`). Em **Storage → Settings → S3 Connection**, crie uma *access key*.
3. **Vercel:** importe o repositório e cadastre as variáveis:

| Variável | Valor |
|---|---|
| `DATABASE_URL` | connection string do **Transaction pooler** (porta **6543**) |
| `DATABASE_SSL` | `true` |
| `DATABASE_PREPARE` | `false` (obrigatório com o pooler na porta 6543) |
| `DATABASE_POOL_MAX` | `3` (funções serverless abrem várias instâncias) |
| `APP_SECRET` | texto aleatório longo |
| `SITE_URL` | `https://SEU-PROJETO.vercel.app` (ou seu domínio) |
| `STORAGE_DRIVER` | `s3` |
| `S3_ENDPOINT` | `https://SEU_PROJETO.storage.supabase.co/storage/v1/s3` |
| `S3_REGION` | `sa-east-1` |
| `S3_BUCKET` | `imagens` |
| `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | a access key criada no passo 2 |
| `S3_PUBLIC_URL` | `https://SEU_PROJETO.supabase.co/storage/v1/object/public/imagens` |
| `ANTHROPIC_API_KEY` | opcional — ativa o assistente com IA |

4. Em **Settings → Functions → Function Region**, escolha **São Paulo (gru1)** (perto do banco) e faça *Redeploy*.
5. Configure o domínio e atualize `SITE_URL` (*Redeploy* depois de mudar variáveis).

> Sem o armazenamento em nuvem (passo 2), as fotos enviadas pelo painel ficam guardadas no próprio banco de dados (a tabela `media` é criada sozinha) e são servidas com cache da CDN. Para um cardápio comum isso basta; o S3 só compensa com muitas fotos.

### Opção B — VPS/servidor próprio com Docker
```bash
cp .env.example .env
```
Preencha `.env` (inclua `POSTGRES_PASSWORD` e `SITE_URL`).
```bash
docker compose --profile setup run --rm setup
```
```bash
docker compose up -d app
```
Coloque um proxy HTTPS na frente (Caddy, Nginx + Let's Encrypt, Cloudflare). As fotos ficam no volume `uploads`.

### Opção C — Node puro
```bash
npm ci
```
```bash
npm run build
```
```bash
npm run start
```

Verificação de saúde: `GET /api/health` (retorna 503 se o banco estiver fora).

---

## Assistente virtual com IA

Chat no canto do site (botão **"Dúvidas?"**) que responde clientes sobre cardápio, sabores, ingredientes, tamanhos, preços, bordas, combos, promoções, horários, bairros e taxas de entrega, retirada e formas de pagamento, e indica sabores com link direto para o produto. Usa o modelo **Claude** (Anthropic).

- **Responde só com dados reais:** a cada mensagem, o servidor monta o contexto a partir do que está cadastrado no painel (cardápio, preços, horários, bairros, pagamentos, promoções, situação aberta/fechada) e do campo *Informações extras* em Configurações → Assistente IA. Quando algo não está cadastrado, ele diz que não sabe e indica os canais de contato.
- **Não faz pedidos e não acessa dados de clientes:** não tem ferramentas nem acesso ao banco além das informações públicas da loja. Orienta o cliente a montar o pedido no cardápio e acompanhar em `/acompanhar`.
- **Privacidade:** a conversa fica apenas na aba do navegador do cliente (não é gravada no servidor). As mensagens e as informações públicas da loja são enviadas à API da Anthropic para gerar a resposta. O chat avisa para não enviar dados pessoais.
- **Ativar:** crie uma chave em https://console.anthropic.com (exige créditos pré-pagos), coloque em `ANTHROPIC_API_KEY` e faça *Redeploy*. Para desligar sem remover a chave: Configurações → Assistente IA.
- **Custo e limites:** modelo padrão `claude-opus-5-5` (configurável em `AI_CHAT_MODEL`), com esforço baixo para respostas rápidas e cache do contexto. Estimativa: alguns centavos de dólar por mensagem (cerca de 3 mil tokens de entrada e algumas centenas de saída). Limites: 25 mensagens a cada 15 minutos por visitante e `AI_CHAT_DAILY_LIMIT` (padrão 500) mensagens por dia no total — ajuste para controlar o gasto, e defina também um limite de gasto mensal no Console da Anthropic.
- **Segurança:** recusa de segurança é redirecionada automaticamente pela API para o modelo recomendado (*server-side fallbacks*); links nas respostas só são clicáveis quando apontam para páginas do próprio site.

---

## Testes

```bash
npm run typecheck
```
```bash
npm run lint
```
```bash
npm test
```
Testes ponta a ponta (usam um **banco separado que será apagado** a cada execução, compilam e sobem o servidor de produção na porta 3100):
```bash
E2E_DATABASE_URL=postgres://usuario:senha@localhost:5432/vilafratelli_test npm run test:e2e
```

Cobertura atual: 36 testes unitários (preços, meio a meio, bordas por tamanho, promoções por dia/validade, combos, cupons, totais nunca negativos, Pix/CRC, horários cruzando meia-noite, agendamento, utilitários) e 15 testes E2E (pedido completo com cupom e troco, reutilização de cupom bloqueada, acompanhamento com atualização pelo painel, recálculo de preço no servidor, CSRF, login do painel, permissões, alteração de preço, cupons, pausa de pedidos, SEO, cabeçalhos de segurança, cadastro/login/endereços no celular, menu móvel, ausência de rolagem horizontal).

Lighthouse (perfil celular, servidor de produção): Acessibilidade 100, Boas práticas 100, SEO 100 nas páginas públicas, Desempenho 90–97.

---

## Segurança e LGPD

- Senhas com **Argon2id**; sessões com token aleatório (só o hash no banco), cookie `httpOnly`, `SameSite=Lax`, `Secure` e prefixo `__Host-` em produção.
- **Limite de tentativas** (login por IP e por e-mail, bloqueio temporário da conta, cadastro, recuperação de senha, pedidos, consulta de pedido, avaliações, cotação) persistido no banco.
- Mensagens genéricas no login e na recuperação de senha (evita descobrir e-mails cadastrados).
- Rotas e ações do painel protegidas no servidor por **perfil de permissão** (não apenas escondidas na interface).
- Validação de **todos** os dados no servidor (Zod); consultas parametrizadas (Drizzle) contra SQL Injection; React escapa conteúdo (XSS); JSON-LD com escape.
- **CSRF**: Server Actions verificam a origem; rotas de API checam o cabeçalho `Origin`.
- Cabeçalhos: Content-Security-Policy, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS (com HTTPS).
- Uploads: conteúdo verificado e **re-codificado** (remove metadados/EXIF e qualquer carga maliciosa), limite de 8 MB, sem SVG; rota de mídia bloqueia *path traversal*.
- Webhook de pagamento com verificação de assinatura e confirmação consultando a API do provedor (valor conferido).
- Tokens de recuperação com hash, uso único e validade de 1 h; redefinir senha encerra todas as sessões.
- Link de acompanhamento com token aleatório de 192 bits; telefone mascarado.
- RLS habilitado em todas as tabelas (proteção extra se o banco for exposto por API automática).
- **Registro de atividades** do painel e logs de erro estruturados (JSON) do servidor.
- **Registros de acesso (Marco Civil, art. 15)**: login, cadastro, troca de senha, pedido e avaliação guardam data/hora, IP e navegador por 6 meses (tabela `audit_logs`, `entity = 'access'`), apagados automaticamente pela tarefa diária.
- **Sem e-mail configurado**, "Esqueci minha senha" orienta o cliente a falar com a pizzaria, e a equipe gera um link de nova senha (1 h, uso único) em Clientes → cliente → "Gerar link de nova senha", com botão para enviar pelo WhatsApp.
- **LGPD**: política de privacidade, consentimento para cookies de medição, opt-in explícito para marketing, exportação dos dados pelo titular e exclusão (anonimização) da conta; dados de clientes visíveis no painel apenas para gerentes e administradores.

---

## Operação da pizzaria (painel)

- **Cozinha** (`/admin/cozinha`): pedidos em colunas, botão para avançar etapa, som, **impressão automática** da comanda (escolha "via da cozinha" ou "comanda completa"; para imprimir sem a janela de confirmação, abra o Chrome do computador da cozinha com `--kiosk-printing`).
- **Notificações no celular** (Dashboard ou "Minha segurança"): "Receber notificações neste aparelho". Chega aviso de pedido novo mesmo com o site fechado (Android/Chrome e computador; no iPhone, adicione o site à Tela de Início primeiro). As chaves (VAPID) são geradas e guardadas no banco automaticamente — ou defina `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY`.
- **Relógio da automação** (Configurações → Automação de pedidos): liga o agendador do Supabase (pg_cron + pg_net) para chamar `/api/cron/pedidos` a cada minuto; alternativa: cron-job.org com o endereço mostrado no painel (tem código secreto).
- **Verificação em duas etapas** ("Minha segurança"): código do aplicativo autenticador depois da senha, com 8 códigos de recuperação. Vale também para o login pela área do cliente. Administradores podem desligar a de alguém em Equipe.
- **Editar pedido**: quantidade/remoção de itens, taxa de entrega e desconto extra, com motivo registrado.
- **Exportar planilha** (Pedidos → "Exportar planilha"): CSV com os filtros da tela, só para gerente/administrador.
- **Ajustes recomendados** (Dashboard): agendamento, retirada, texto "Sobre nós" factual e padronização de textos importados — um clique.
- Tabelas criadas automaticamente quando usadas: `media`, `app_secrets`, `push_subscriptions`, `user_totp` (todas com RLS).

---

## Tarefa diária automática

`vercel.json` agenda `/api/cron/daily` uma vez por dia (permitido no plano gratuito da Vercel). Ela faz uma consulta ao banco — **evita que o Supabase gratuito pause o projeto por 7 dias sem uso** —, avança pedidos com etapas vencidas e apaga dados vencidos (limites de tentativa, sessões e links expirados, registros de acesso com mais de 6 meses). Opcional: crie a variável `CRON_SECRET` na Vercel para que só ela possa chamar essa rota.

---

## Backups

```bash
DATABASE_URL=postgres://... ./scripts/backup.sh /caminho/backups 30
```
Gera `pg_dump` (formato custom) + pacote das fotos locais e apaga cópias com mais de 30 dias. Agende diariamente (cron). Restaurar:
```bash
pg_restore --clean --if-exists --no-owner -d "$DATABASE_URL" arquivo.dump
```
Em bancos gerenciados, ative também o backup automático do provedor.

---

## Checklist antes de publicar

O dashboard do painel mostra este checklist automaticamente:

- [ ] WhatsApp, telefone, e-mail e redes sociais (Configurações → Contato)
- [ ] Endereço e link do Google Maps
- [ ] Horários de funcionamento (Entrega e horários)
- [ ] Bairros atendidos, taxas, prazos e pedido mínimo — **remova os bairros de exemplo**
- [ ] Cardápio real: produtos, preços, tamanhos, bordas e adicionais — **substitua os produtos de exemplo** e as fotos ilustrativas por fotos reais
- [ ] Formas de pagamento e chave Pix
- [ ] Texto "Sobre nós", logotipo, razão social, CNPJ e e-mail de privacidade
- [ ] SEO (título com cidade/bairro), Google Search Console e Analytics
- [ ] Remover o cupom de exemplo `BEMVINDO10` e a promoção de exemplo
- [ ] Marcar "Revisei o catálogo" em Configurações → Publicação (enquanto não marcar, o site mostra aos clientes o aviso "Site em fase de testes")
- [ ] SMTP configurado (recuperação de senha automática; sem ele, a equipe envia o link pelo WhatsApp)
- [ ] Na Vercel: plano **Pro** para uso comercial (o plano Hobby é só para uso pessoal, pelos termos da Vercel)
- [ ] Backup diário agendado

---

## Limitações conhecidas

- **Tempo real**: o acompanhamento do pedido consulta o status a cada 10 s (e o painel a cada 20 s). É confiável em qualquer hospedagem, inclusive serverless; não usa WebSocket.
- **Fotos**: as imagens incluídas são fotografias reais do Unsplash (licença gratuita para uso comercial — veja `CREDITS.md`), usadas como **ilustração**; não são fotos do estabelecimento e o site indica isso. Pizzas doces de exemplo aparecem com ilustração "Foto em breve" até receberem foto.
- **Logotipo**: foi criada uma marca tipográfica provisória (arco de vila + manjericão). Envie o logotipo oficial em Configurações → Loja.
- **Pagamento online e WhatsApp automático**: dependem de credenciais externas (ver acima) e não foram testados com contas reais.
