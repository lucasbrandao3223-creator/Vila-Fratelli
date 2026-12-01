import Image from "next/image";
import { requireStaff } from "@/lib/auth/session";
import { getSettings } from "@/lib/services/settings";
import { saveSettingsAction, enableClockAction, disableClockAction, verifyEmailAction } from "../../actions/admin-misc";
import { CopyButton } from "@/components/site/copy-button";
import { ActionForm } from "@/components/admin/action-form";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { Alert, Badge } from "@/components/ui/misc";
import { mercadoPagoConfigured } from "@/lib/payments/mercadopago";
import { whatsappCloudConfigured } from "@/lib/services/notifications";
import { emailConfigured } from "@/lib/services/email";
import { assistantConfigured } from "@/lib/services/assistant";
import { formatPhone } from "@/lib/utils";
import { SITE_URL } from "@/lib/env";

export const metadata = { title: "Configurações" };

function Status({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-xl bg-cream-50 px-3 py-2 text-sm">
      <span>{label}</span>
      <Badge tone={ok ? "green" : "outline"}>{ok ? "Configurado" : "Não configurado"}</Badge>
    </li>
  );
}

export default async function SettingsAdmin() {
  await requireStaff("settings");
  const s = await getSettings();
  const { clockStatus, clockUrl } = await import("@/lib/services/realtime-clock");
  const [clock, clockLink] = await Promise.all([clockStatus(), clockUrl()]);
  const nav = [
    ["automacao", "Automação de pedidos"],
    ["loja", "Loja"],
    ["contato", "Contato"],
    ["endereco", "Endereço"],
    ["pagamentos", "Pagamentos"],
    ["integracoes", "Integrações"],
    ["assistente", "Assistente IA"],
    ["avaliacoes-google", "Avaliações no Google"],
    ["seo", "SEO"],
    ["legal", "Dados legais"],
    ["manutencao", "Manutenção"],
    ["publicacao", "Publicação"],
  ];
  return (
    <div className="space-y-6">
      <AdminHeader title="Configurações" description="Informações da pizzaria exibidas no site. Campos vazios simplesmente não aparecem — nada é inventado." />
      <nav className="no-scrollbar flex gap-2 overflow-x-auto" aria-label="Seções">
        {nav.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="shrink-0 rounded-full bg-paper px-4 py-2 text-sm font-semibold text-ink-700 ring-1 ring-ink-200 hover:bg-cream-100">
            {label}
          </a>
        ))}
      </nav>

      <Panel
        id="automacao"
        title="Automação de pedidos"
        description="Os pedidos avançam de etapa sozinhos: confirmado, em preparo, saiu para entrega (ou pronto para retirada). O cliente acompanha tudo pela página do pedido. Você continua podendo avançar ou cancelar manualmente a qualquer momento."
      >
        <ActionForm action={saveSettingsAction}>
          <input type="hidden" name="section" value="automation" />
          <Checkbox name="enabled" defaultChecked={s.automation.enabled} label="Avançar os pedidos automaticamente" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Confirmar o pedido após (min)" htmlFor="confirmAfter" hint="0 = confirma na hora em que chega">
              <Input id="confirmAfter" name="confirmAfter" type="number" inputMode="numeric" min={0} max={120} defaultValue={s.automation.confirmAfter} />
            </Field>
            <Field label="Começar o preparo após (min)" htmlFor="preparingAfter" hint="Contado a partir da confirmação">
              <Input id="preparingAfter" name="preparingAfter" type="number" inputMode="numeric" min={0} max={240} defaultValue={s.automation.preparingAfter} />
            </Field>
            <Field label="Tempo de preparo (min)" htmlFor="readyAfter" hint="Depois disso: saiu para entrega / pronto para retirada">
              <Input id="readyAfter" name="readyAfter" type="number" inputMode="numeric" min={1} max={240} defaultValue={s.automation.readyAfter} />
            </Field>
            <Field label="Tempo médio de entrega (min)" htmlFor="deliveryMinutes" hint="Usado em pedidos agendados e na opção abaixo">
              <Input id="deliveryMinutes" name="deliveryMinutes" type="number" inputMode="numeric" min={1} max={240} defaultValue={s.automation.deliveryMinutes} />
            </Field>
          </div>
          <div className="space-y-2">
            <Checkbox
              name="autoDeliver"
              defaultChecked={s.automation.autoDeliver}
              label="Marcar como entregue automaticamente"
              description="Após o tempo médio de entrega (ou de espera na retirada). Deixe desligado se prefere confirmar a entrega você mesmo — é quando o cliente ganha os pontos de fidelidade."
            />
            <Checkbox name="waitPixPayment" defaultChecked={s.automation.waitPixPayment} label="Pedidos com Pix: só confirmar depois que eu marcar o pagamento como pago" />
          </div>
          <p className="text-xs text-ink-500">
            Pedidos com pagamento online só são confirmados depois que o pagamento é aprovado. Pedidos agendados entram em preparo com antecedência para ficarem prontos no horário escolhido. As
            etapas avançam a cada minuto com o relógio abaixo ligado (sem ele, quando o cliente ou a equipe abrem o pedido ou o painel).
          </p>
        </ActionForm>
        <div id="relogio" className="mt-6 space-y-4 border-t border-ink-200/60 pt-5">
          <div>
            <p className="font-semibold text-ink-900">Relógio da automação (a cada minuto)</p>
            <p className="text-sm text-ink-600">Faz os pedidos avançarem na hora certa mesmo sem ninguém com o site aberto — e as notificações saem na hora.</p>
          </div>
          {clock?.active ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-basil-50 px-3 py-1 text-sm font-semibold text-basil-700">
                Ligado no Supabase{clock.lastRun ? ` · última execução ${new Date(clock.lastRun).toLocaleTimeString("pt-BR", { timeZone: s.timezone, hour: "2-digit", minute: "2-digit" })}${clock.lastStatus && clock.lastStatus !== "succeeded" ? ` (${clock.lastStatus})` : ""}` : ""}
              </span>
              <ActionForm action={disableClockAction} submitLabel="Desligar relógio" submitVariant="ghost" submitSize="sm" className="space-y-0">
                {null}
              </ActionForm>
            </div>
          ) : (
            <>
              <div className="rounded-2xl bg-cream-50 p-4">
                <p className="text-sm font-semibold text-ink-800">Opção 1 — automático (recomendado)</p>
                <p className="mb-3 text-sm text-ink-600">Usa o agendador do próprio Supabase, sem custo. Um clique.</p>
                <ActionForm action={enableClockAction} submitLabel="Ligar relógio no Supabase" submitSize="sm" className="space-y-0">
                  {null}
                </ActionForm>
              </div>
              <div className="rounded-2xl bg-cream-50 p-4 text-sm text-ink-700">
                <p className="font-semibold text-ink-800">Opção 2 — serviço externo gratuito</p>
                <p className="mt-1">
                  Crie uma conta grátis em <strong>cron-job.org</strong>, clique em “Create cronjob”, cole o endereço abaixo e escolha “Every 1 minute”. Não compartilhe este endereço: ele tem um código secreto.
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <code className="max-w-full rounded-lg bg-paper px-2 py-1 font-mono text-xs break-all ring-1 ring-ink-200">{clockLink}</code>
                  <CopyButton text={clockLink} label="Copiar endereço" />
                </div>
              </div>
            </>
          )}
        </div>
      </Panel>

      <Panel id="loja" title="Loja">
        <ActionForm action={saveSettingsAction}>
          <input type="hidden" name="section" value="store" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome completo" htmlFor="name"><Input id="name" name="name" defaultValue={s.store.name} maxLength={80} /></Field>
            <Field label="Nome curto" htmlFor="shortName"><Input id="shortName" name="shortName" defaultValue={s.store.shortName} maxLength={40} /></Field>
            <Field label="Slogan" htmlFor="slogan" className="sm:col-span-2"><Input id="slogan" name="slogan" defaultValue={s.store.slogan} maxLength={160} /></Field>
            <Field label="Descrição curta (rodapé e buscadores)" htmlFor="description" className="sm:col-span-2"><Textarea id="description" name="description" defaultValue={s.store.description} maxLength={600} rows={2} /></Field>
            <Field label='Título da página "Sobre nós"' htmlFor="aboutTitle"><Input id="aboutTitle" name="aboutTitle" defaultValue={s.store.aboutTitle} maxLength={120} /></Field>
            <Field label="Ano de fundação" htmlFor="foundedYear" hint="Opcional"><Input id="foundedYear" name="foundedYear" defaultValue={s.store.foundedYear} maxLength={4} inputMode="numeric" /></Field>
            <Field label='Texto "Sobre nós" (história real da pizzaria)' htmlFor="aboutText" hint="Um parágrafo por linha. Enquanto vazio, o site mostra um texto genérico, sem fatos inventados." className="sm:col-span-2">
              <Textarea id="aboutText" name="aboutText" defaultValue={s.store.aboutText} maxLength={3000} rows={6} />
            </Field>
            <Field label="Logotipo" htmlFor="logo" hint="PNG/WebP com fundo transparente. Sem logotipo, usamos a marca tipográfica padrão.">
              <input id="logo" name="logo" type="file" accept="image/png,image/webp,image/jpeg" className="text-sm" />
            </Field>
            {s.store.logoUrl && (
              <div className="flex items-center gap-4">
                <div className="relative h-14 w-40 rounded-xl bg-cream-100">
                  <Image src={s.store.logoUrl} alt="Logotipo atual" fill className="object-contain p-2" sizes="160px" />
                </div>
                <Checkbox name="removeLogo" label="Remover logotipo" />
              </div>
            )}
          </div>
        </ActionForm>
      </Panel>

      <Panel id="contato" title="Contato" description="O WhatsApp é usado no botão flutuante e para o cliente enviar o resumo do pedido.">
        <ActionForm action={saveSettingsAction}>
          <input type="hidden" name="section" value="contact" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="WhatsApp (com DDD)" htmlFor="whatsapp"><Input id="whatsapp" name="whatsapp" type="tel" defaultValue={formatPhone(s.contact.whatsapp)} placeholder="(00) 00000-0000" /></Field>
            <Field label="Telefone" htmlFor="phone"><Input id="phone" name="phone" type="tel" defaultValue={formatPhone(s.contact.phone)} /></Field>
            <Field label="E-mail" htmlFor="email"><Input id="email" name="email" type="email" defaultValue={s.contact.email} /></Field>
            <Field label="Instagram" htmlFor="instagram" hint="@usuario ou link"><Input id="instagram" name="instagram" defaultValue={s.contact.instagram} /></Field>
            <Field label="Facebook (link)" htmlFor="facebook"><Input id="facebook" name="facebook" defaultValue={s.contact.facebook} /></Field>
          </div>
        </ActionForm>
      </Panel>

      <Panel id="endereco" title="Endereço">
        <ActionForm action={saveSettingsAction}>
          <input type="hidden" name="section" value="address" />
          <div className="grid gap-4 sm:grid-cols-6">
            <Field label="Rua" htmlFor="street" className="sm:col-span-4"><Input id="street" name="street" defaultValue={s.address.street} /></Field>
            <Field label="Número" htmlFor="number" className="sm:col-span-2"><Input id="number" name="number" defaultValue={s.address.number} /></Field>
            <Field label="Complemento" htmlFor="complement" className="sm:col-span-2"><Input id="complement" name="complement" defaultValue={s.address.complement} /></Field>
            <Field label="Bairro" htmlFor="neighborhood" className="sm:col-span-2"><Input id="neighborhood" name="neighborhood" defaultValue={s.address.neighborhood} /></Field>
            <Field label="CEP" htmlFor="cep" className="sm:col-span-2"><Input id="cep" name="cep" defaultValue={s.address.cep} maxLength={9} /></Field>
            <Field label="Cidade" htmlFor="city" className="sm:col-span-3"><Input id="city" name="city" defaultValue={s.address.city} /></Field>
            <Field label="UF" htmlFor="state" className="sm:col-span-1"><Input id="state" name="state" defaultValue={s.address.state} maxLength={2} className="uppercase" /></Field>
            <Field label="Link do Google Maps" htmlFor="mapsUrl" className="sm:col-span-2"><Input id="mapsUrl" name="mapsUrl" defaultValue={s.address.mapsUrl} placeholder="https://maps.app.goo.gl/..." /></Field>
          </div>
        </ActionForm>
      </Panel>

      <Panel id="pagamentos" title="Pagamentos e regras de preço">
        <ActionForm action={saveSettingsAction}>
          <input type="hidden" name="section" value="payments" />
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-3">
              <Checkbox name="cashEnabled" defaultChecked={s.payments.cashEnabled} label="Dinheiro (com opção de troco)" />
              <Checkbox name="pixOnDeliveryEnabled" defaultChecked={s.payments.pixOnDeliveryEnabled} label="Pix na entrega ou retirada" description="O cliente paga por Pix na hora de receber (QR da maquininha ou chave informada pelo entregador). Não precisa cadastrar chave aqui." />
              <Checkbox name="cardOnDeliveryEnabled" defaultChecked={s.payments.cardOnDeliveryEnabled} label="Cartão na entrega/retirada" />
              <Field label="Bandeiras aceitas (texto para o cliente)" htmlFor="cardBrandsNote"><Input id="cardBrandsNote" name="cardBrandsNote" defaultValue={s.payments.cardBrandsNote} maxLength={160} placeholder="Ex.: Visa, Mastercard, Elo — crédito e débito" /></Field>
              <Checkbox name="onlineEnabled" defaultChecked={s.payments.onlineEnabled} label="Pagamento online (Mercado Pago)" description={mercadoPagoConfigured() ? "Credenciais encontradas no servidor." : "Requer MERCADOPAGO_ACCESS_TOKEN e MERCADOPAGO_WEBHOOK_SECRET no servidor. Sem elas, a opção não aparece no checkout."} />
              <Field label="Regra de preço do meio a meio" htmlFor="halfHalfRule">
                <Select id="halfHalfRule" name="halfHalfRule" defaultValue={s.ordering.halfHalfRule}>
                  <option value="max">Cobrar pelo sabor mais caro</option>
                  <option value="average">Cobrar a média dos sabores</option>
                </Select>
              </Field>
            </div>
            <div className="space-y-3 rounded-2xl bg-cream-50 p-4">
              <Checkbox name="pixEnabled" defaultChecked={s.payments.pixEnabled} label="Pix (QR Code e copia e cola gerados com o valor do pedido)" description="O dinheiro cai direto na conta da chave abaixo. Confirme o recebimento no pedido." />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Tipo da chave" htmlFor="pixKeyType">
                  <Select id="pixKeyType" name="pixKeyType" defaultValue={s.payments.pixKeyType}>
                    <option value="cnpj">CNPJ</option>
                    <option value="cpf">CPF</option>
                    <option value="email">E-mail</option>
                    <option value="phone">Telefone</option>
                    <option value="random">Chave aleatória</option>
                  </Select>
                </Field>
                <Field label="Chave Pix" htmlFor="pixKey"><Input id="pixKey" name="pixKey" defaultValue={s.payments.pixKey} maxLength={140} /></Field>
                <Field label="Nome do recebedor" htmlFor="pixMerchantName" hint="Até 25 caracteres, como no banco"><Input id="pixMerchantName" name="pixMerchantName" defaultValue={s.payments.pixMerchantName} maxLength={25} /></Field>
                <Field label="Cidade do recebedor" htmlFor="pixMerchantCity" hint="Até 15 caracteres"><Input id="pixMerchantCity" name="pixMerchantCity" defaultValue={s.payments.pixMerchantCity} maxLength={15} /></Field>
              </div>
            </div>
          </div>
        </ActionForm>
      </Panel>

      <Panel id="integracoes" title="Integrações" description="Credenciais secretas ficam em variáveis de ambiente no servidor (nunca no banco). Aqui você vê o que está ativo e configura identificadores públicos.">
        <ul className="mb-5 grid gap-2 sm:grid-cols-2">
          <Status ok={mercadoPagoConfigured()} label="Mercado Pago (pagamento online)" />
          <Status ok={whatsappCloudConfigured()} label="WhatsApp Cloud API (mensagens automáticas)" />
          <Status ok={emailConfigured()} label="E-mail SMTP (recuperação de senha e confirmações)" />
          <Status ok={!!s.contact.whatsapp} label="WhatsApp da loja (envio do pedido pelo cliente)" />
          <Status ok={assistantConfigured()} label="Assistente virtual com IA (Anthropic)" />
        </ul>
        <div id="email" className="mb-6 rounded-2xl bg-cream-50 p-4 text-sm text-ink-700">
          <p className="font-semibold text-ink-900">E-mail automático (confirmação de pedido, “saiu para entrega” e “esqueci minha senha”)</p>
          {emailConfigured() ? (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-basil-50 px-3 py-1 font-semibold text-basil-700">Ligado</span>
              <ActionForm action={verifyEmailAction} submitLabel="Enviar e-mail para mim, para conferir" submitVariant="secondary" submitSize="sm" className="space-y-0">
                {null}
              </ActionForm>
            </div>
          ) : (
            <>
              <p className="mt-1">Dá para usar um Gmail da pizzaria, de graça (até 500 e-mails por dia):</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5">
                <li>Na conta Google da pizzaria, ative a “Verificação em duas etapas” (myaccount.google.com → Segurança).</li>
                <li>Ainda em Segurança, abra “Senhas de app”, crie uma chamada “Site” e copie a senha de 16 letras.</li>
                <li>
                  Na Vercel: Settings → Environment Variables, crie: <code>SMTP_HOST</code> = <code>smtp.gmail.com</code> · <code>SMTP_PORT</code> = <code>465</code> · <code>SMTP_USER</code> = o Gmail ·{" "}
                  <code>SMTP_PASSWORD</code> = a senha de app · <code>SMTP_FROM</code> = <code>Vila Fratelli &lt;o Gmail&gt;</code>
                </li>
                <li>Faça Redeploy e volte aqui para conferir.</li>
              </ol>
              <p className="mt-2 text-xs text-ink-500">Não mande essa senha por mensagem para ninguém: ela vai só na Vercel.</p>
            </>
          )}
        </div>
        <ActionForm action={saveSettingsAction}>
          <input type="hidden" name="section" value="integrations" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Google Analytics 4" htmlFor="ga4Id" hint="G-XXXXXXX"><Input id="ga4Id" name="ga4Id" defaultValue={s.analytics.ga4Id} /></Field>
            <Field label="Google Tag Manager" htmlFor="gtmId" hint="GTM-XXXXXX"><Input id="gtmId" name="gtmId" defaultValue={s.analytics.gtmId} /></Field>
            <Field label="Meta Pixel (Facebook/Instagram Ads)" htmlFor="metaPixelId" hint="Somente números"><Input id="metaPixelId" name="metaPixelId" defaultValue={s.analytics.metaPixelId} /></Field>
            <Field label="Google Search Console" htmlFor="gsv" hint="Código de verificação (meta tag)"><Input id="gsv" name="googleSiteVerification" defaultValue={s.analytics.googleSiteVerification} /></Field>
          </div>
          <p className="text-xs text-ink-500">Ferramentas de medição só são carregadas após o visitante aceitar o aviso de cookies (LGPD).</p>
          <div className="space-y-2">
            <Checkbox name="whatsappAutoStatus" defaultChecked={s.notifications.whatsappAutoStatus} label="Enviar status do pedido automaticamente pelo WhatsApp" description="Requer WhatsApp Cloud API configurada e template aprovado pela Meta." />
            <Checkbox name="emailOrderConfirmation" defaultChecked={s.notifications.emailOrderConfirmation} label="Enviar e-mails de confirmação e status (quando o cliente informa e-mail)" />
          </div>
        </ActionForm>
      </Panel>

      <Panel
        id="assistente"
        title="Assistente virtual (IA)"
        description="Chat no site que tira dúvidas sobre cardápio, preços, entrega, horários e pagamento, e indica sabores. Ele responde só com as informações cadastradas no painel e não acessa dados de clientes."
      >
        {!assistantConfigured() && (
          <Alert tone="warning" className="mb-4">
            Para o chat aparecer no site, é preciso configurar a variável <strong>ANTHROPIC_API_KEY</strong> no servidor (chave da API da Anthropic, com créditos). Veja o README.
          </Alert>
        )}
        <ActionForm action={saveSettingsAction}>
          <input type="hidden" name="section" value="assistant" />
          <Checkbox name="enabled" defaultChecked={s.assistant.enabled} label="Mostrar o assistente no site" />
          <Field
            label="Informações extras para o assistente"
            htmlFor="extraInfo"
            hint="Opcional. Ex.: perguntas frequentes, se aceitam vale-refeição, política de troca, se a massa tem lactose. Escreva só informações verdadeiras — o assistente vai repassá-las aos clientes."
          >
            <Textarea id="extraInfo" name="extraInfo" defaultValue={s.assistant.extraInfo} maxLength={3000} rows={5} />
          </Field>
        </ActionForm>
      </Panel>

      <Panel
        id="avaliacoes-google"
        title="Avaliações no Google"
        description="Depois de avaliar um pedido no site, o cliente vê um botão para publicar a avaliação também no Google (o texto é copiado para ele só colar). O Google não permite publicar avaliações em nome do cliente: ele precisa confirmar lá, com a conta Google dele."
      >
        <ActionForm action={saveSettingsAction}>
          <input type="hidden" name="section" value="reviews" />
          <Field
            label="Link para avaliar no Google"
            htmlFor="googleReviewUrl"
            hint="No Perfil da Empresa no Google: “Pedir avaliações” → copie o link (ex.: https://g.page/r/…/review). Deixe em branco para não mostrar o botão."
          >
            <Input id="googleReviewUrl" name="googleReviewUrl" type="url" inputMode="url" placeholder="https://g.page/r/..." defaultValue={s.reviews.googleReviewUrl} />
          </Field>
          <p className="text-xs text-ink-500">
            O botão aparece para todos que avaliam, com qualquer nota. Pelas regras do Google, não é permitido pedir avaliação no Google só para quem deu nota alta.
          </p>
        </ActionForm>
      </Panel>

      <Panel id="seo" title="SEO" description="Título e descrição exibidos no Google. Deixe em branco para usar o padrão.">
        <ActionForm action={saveSettingsAction}>
          <input type="hidden" name="section" value="seo" />
          <Field label="Título (até 70 caracteres)" htmlFor="seoTitle"><Input id="seoTitle" name="title" defaultValue={s.seo.title} maxLength={70} placeholder="Vila Fratelli Pizzaria — Pizzaria em [sua cidade]" /></Field>
          <Field label="Descrição (até 170 caracteres)" htmlFor="seoDesc"><Textarea id="seoDesc" name="description" defaultValue={s.seo.description} maxLength={170} rows={2} /></Field>
          <Field label="Palavras-chave" htmlFor="seoKw" hint="Separadas por vírgula, ex.: pizzaria em [bairro], pizza delivery [cidade]"><Input id="seoKw" name="keywords" defaultValue={s.seo.keywords} maxLength={300} /></Field>
        </ActionForm>
        <div className="mt-6 space-y-3 rounded-2xl bg-cream-50 p-4 text-sm text-ink-700">
          <p className="font-semibold text-ink-900">Para aparecer bem no Google (feito uma vez, pela pizzaria)</p>
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              <strong>Perfil da Empresa no Google</strong> (o que mais traz cliente: aparece no Maps e na busca “pizzaria perto de mim”): acesse <strong>business.google.com</strong>, procure
              “{s.store.name}”, reivindique ou crie o perfil e confirme pelo código que o Google envia. No perfil, em “Site”, coloque <code className="break-all">{SITE_URL}</code> e, em “Pedido on-line”, coloque{" "}
              <code className="break-all">{SITE_URL}/cardapio</code>. Depois copie o link de “Pedir avaliações” e cole em “Avaliações no Google”, aqui nas Configurações.
            </li>
            <li>
              <strong>Google Search Console</strong> (o Google passa a ler todas as páginas do site): acesse <strong>search.google.com/search-console</strong> → “Prefixo do URL” → <code className="break-all">{SITE_URL}</code> →
              método “Tag HTML”. Copie só o código de dentro de <code>content=&quot;…&quot;</code>, cole em Integrações → “Google Search Console”, salve e clique em “Verificar” lá. Depois, em “Sitemaps”, envie{" "}
              <code className="break-all">{SITE_URL}/sitemap.xml</code>.
            </li>
            <li>Com domínio próprio (ex.: .com.br), refaça o passo 2 com o endereço novo.</li>
          </ol>
          <p className="text-xs text-ink-500">O site já informa ao Google: endereço e localização no mapa, horários, telefone, bairros atendidos, formas de pagamento, faixa de preço, cardápio completo com preços e perguntas frequentes.</p>
        </div>
      </Panel>

      <Panel id="legal" title="Dados legais" description="Usados na política de privacidade, termos de uso e rodapé.">
        <ActionForm action={saveSettingsAction}>
          <input type="hidden" name="section" value="legal" />
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Razão social" htmlFor="companyName"><Input id="companyName" name="companyName" defaultValue={s.legal.companyName} /></Field>
            <Field label="CNPJ" htmlFor="cnpj"><Input id="cnpj" name="cnpj" defaultValue={s.legal.cnpj} /></Field>
            <Field label="E-mail para privacidade (LGPD)" htmlFor="privacyEmail"><Input id="privacyEmail" name="privacyEmail" type="email" defaultValue={s.legal.privacyEmail} /></Field>
            <Field label="Encarregado de dados (opcional)" htmlFor="privacyOfficer" hint="Nome de quem responde pedidos sobre dados pessoais. Pequenas empresas podem só informar o e-mail."><Input id="privacyOfficer" name="privacyOfficer" defaultValue={s.legal.privacyOfficer} /></Field>
            <Field label="Prazo para reembolso (dias)" htmlFor="refundDays" hint="Em quantos dias o dinheiro é devolvido quando há reembolso. Aparece na política de reembolso."><Input id="refundDays" name="refundDays" type="number" inputMode="numeric" min={1} max={60} defaultValue={s.legal.refundDays ?? ""} /></Field>
          </div>
          <Checkbox name="sellsAlcohol" defaultChecked={s.legal.sellsAlcohol} label="Vendo bebidas alcoólicas" description="Mostra o aviso obrigatório “Venda proibida para menores de 18 anos” no rodapé, no carrinho e nos termos." />
          <p className="text-xs text-ink-500">O rodapé mostra razão social, CNPJ, endereço e contatos, como exige a lei do comércio eletrônico (Decreto 7.962/2013). Preencha também o endereço e o contato.</p>
        </ActionForm>
      </Panel>

      <Panel id="manutencao" title="Modo manutenção" description="Visitantes veem uma página de manutenção; a equipe logada continua vendo o site normalmente.">
        <ActionForm action={saveSettingsAction}>
          <input type="hidden" name="section" value="maintenance" />
          <Checkbox name="enabled" defaultChecked={s.maintenance.enabled} label="Ativar modo manutenção" />
          <Field label="Mensagem" htmlFor="mmsg"><Input id="mmsg" name="message" defaultValue={s.maintenance.message} maxLength={300} /></Field>
        </ActionForm>
      </Panel>

      <Panel id="publicacao" title="Publicação">
        {s.meta.demoData ? <Alert tone="warning" className="mb-4">O aviso de dados de demonstração está ativo. Revise produtos, preços, bairros, taxas e cupons de exemplo antes de marcar como revisado.</Alert> : <Alert tone="success" className="mb-4">Catálogo marcado como revisado.</Alert>}
        <ActionForm action={saveSettingsAction}>
          <input type="hidden" name="section" value="publish" />
          <Checkbox name="reviewed" defaultChecked={!s.meta.demoData} label="Revisei o catálogo, preços e taxas — são informações reais da pizzaria" />
        </ActionForm>
      </Panel>
    </div>
  );
}
