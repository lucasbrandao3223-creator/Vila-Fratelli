import type { Metadata } from "next";
import Link from "next/link";
import { getSettings } from "@/lib/services/settings";
import { assistantEnabled } from "@/lib/services/assistant";
import { L, LegalPage, companyOf } from "../legal";

export const metadata: Metadata = { title: "Política de privacidade", alternates: { canonical: "/privacidade" } };

export default async function PrivacyPage() {
  const s = await getSettings();
  const c = companyOf(s);
  const assistant = await assistantEnabled(s);
  const tracking = !!(s.analytics.ga4Id || s.analytics.gtmId || s.analytics.metaPixelId);
  return (
    <LegalPage eyebrow="Transparência" title="Política de privacidade" current="/privacidade" s={s}>
      <p>
        Esta política explica como <L v={c.name} label="Razão social" /> (CNPJ <L v={c.cnpj} label="CNPJ" />), responsável pela {s.store.name}, trata os seus dados pessoais, de acordo com a Lei Geral
        de Proteção de Dados (Lei nº 13.709/2018 — LGPD). Nós somos o <strong>controlador</strong> dos dados: decidimos como e para que eles são usados.
      </p>

      <h2>1. Quais dados coletamos</h2>
      <p>Pedimos só o necessário para preparar e entregar o seu pedido:</p>
      <ul>
        <li>
          <strong>Identificação e contato:</strong> nome, telefone/WhatsApp e, se você quiser, e-mail.
        </li>
        <li>
          <strong>Entrega:</strong> endereço, número, complemento, bairro, CEP e ponto de referência (não são pedidos na retirada no balcão).
        </li>
        <li>
          <strong>Pedido:</strong> itens, observações, valores, cupom, forma de pagamento escolhida e andamento do pedido.
        </li>
        <li>
          <strong>Conta (opcional):</strong> senha guardada de forma irreversível (hash), endereços salvos, favoritos, pontos de fidelidade e se você aceitou receber promoções.
        </li>
        <li>
          <strong>Avaliações:</strong> nota, comentário e, se você permitir, o primeiro nome.
        </li>
        <li>
          <strong>Segurança:</strong> endereço IP e navegador usados no login e em tentativas de acesso, para bloquear abusos.
        </li>
      </ul>
      <p>
        Não pedimos CPF, data de nascimento ou documentos. Não guardamos dados de cartão: pagamentos online são feitos diretamente no ambiente do provedor de pagamento. Não coletamos dados sensíveis
        (como saúde ou religião) — por isso, não escreva esse tipo de informação nas observações do pedido.
      </p>

      <h2>2. Para que usamos e com qual base legal</h2>
      <ul>
        <li>Receber, preparar, entregar e acompanhar pedidos, e prestar atendimento — <em>execução de contrato</em> (art. 7º, V).</li>
        <li>Avisar sobre o andamento do pedido por WhatsApp ou e-mail — <em>execução de contrato</em>.</li>
        <li>Manter sua conta, endereços salvos e programa de fidelidade — <em>execução de contrato</em>.</li>
        <li>Prevenir fraudes e proteger o site (limite de tentativas, registros de acesso) — <em>legítimo interesse</em> (art. 7º, IX) e cumprimento de obrigação legal.</li>
        <li>Enviar promoções e novidades — somente com o seu <em>consentimento</em> (art. 7º, I), que pode ser retirado a qualquer momento na sua conta.</li>
        <li>Guardar registros de vendas exigidos pela legislação fiscal e de defesa do consumidor — <em>cumprimento de obrigação legal</em> (art. 7º, II).</li>
        <li>
          Contar visitas ao site de forma anônima (quantas pessoas entraram e quais páginas foram vistas), para melhorar o cardápio e o site — <em>legítimo interesse</em> (art. 7º, IX). Essa contagem
          não usa cookies, não guarda seu IP nem identifica você: o código diário usado para não contar a mesma pessoa duas vezes é embaralhado, trocado a cada dia e apagado em até 2 dias. Se o seu
          navegador estiver com “Não rastrear” ligado, a visita nem é contada.
        </li>
        <li>Medir visitas e anúncios (cookies de medição/publicidade) — somente com o seu <em>consentimento</em>. Veja a <Link href="/cookies">Política de cookies</Link>.</li>
      </ul>

      <h2>3. Com quem compartilhamos</h2>
      <p>Não vendemos nem alugamos seus dados. Eles são compartilhados apenas com quem precisa deles para o serviço funcionar:</p>
      <ul>
        <li>Entregadores: nome, telefone e endereço do pedido.</li>
        <li>Hospedagem do site e do banco de dados (Vercel e Supabase).</li>
        <li>Provedor de pagamento online (Mercado Pago), quando você escolhe essa forma de pagamento.</li>
        <li>Serviços de mensagens e e-mail usados para avisar sobre o pedido (WhatsApp/Meta e o provedor de e-mail), quando ativados.</li>
        {assistant && (
          <li>
            Assistente virtual: as mensagens que você escreve no chat “Dúvidas?” são processadas pela Anthropic (fornecedora da inteligência artificial) só para gerar a resposta. O chat não acessa
            seus pedidos nem sua conta — não envie dados pessoais por ele.
          </li>
        )}
        {tracking && <li>Ferramentas de medição e publicidade (Google e/ou Meta), somente se você aceitar os cookies correspondentes.</li>}
        <li>Autoridades públicas, quando houver obrigação legal ou ordem judicial.</li>
      </ul>

      <h2>4. Transferência internacional</h2>
      <p>
        Alguns desses fornecedores guardam ou processam dados em servidores fora do Brasil, principalmente nos Estados Unidos. Escolhemos fornecedores que oferecem garantias de segurança e proteção
        de dados compatíveis com a LGPD (art. 33), e a transferência ocorre para executar o serviço que você contratou.
      </p>

      <h2>5. Por quanto tempo guardamos</h2>
      <ul>
        <li>Pedidos e registros de venda: pelo prazo exigido pela legislação fiscal e do consumidor (em regra, 5 anos).</li>
        <li>Conta, endereços e favoritos: enquanto a conta existir. Ao excluir a conta, os dados pessoais são anonimizados; os registros de venda obrigatórios são mantidos sem identificação direta.</li>
        <li>Registros de acesso (data, hora, endereço IP e navegador de logins, cadastros, pedidos e avaliações): 6 meses, como exige o Marco Civil da Internet (Lei nº 12.965/2014, art. 15). Depois disso são apagados automaticamente.</li>
        <li>Consentimento para promoções: até você retirá-lo.</li>
      </ul>

      <h2>6. Segurança</h2>
      <p>
        Usamos conexão criptografada (HTTPS), senhas com hash, acesso ao painel por perfil e só para quem precisa, registro das ações da equipe e cópias de segurança. Nenhum sistema é 100% imune;
        se acontecer um incidente que possa trazer risco ou dano relevante, avisaremos os titulares afetados e a ANPD, como determina a lei.
      </p>

      <h2>7. Seus direitos</h2>
      <p>Pela LGPD (art. 18), você pode, a qualquer momento e sem custo:</p>
      <ul>
        <li>confirmar se tratamos seus dados e acessá-los;</li>
        <li>corrigir dados incompletos ou desatualizados;</li>
        <li>pedir anonimização, bloqueio ou eliminação de dados desnecessários;</li>
        <li>pedir a portabilidade dos dados;</li>
        <li>saber com quem compartilhamos seus dados;</li>
        <li>retirar o consentimento e saber as consequências de não consentir;</li>
        <li>apresentar reclamação à Autoridade Nacional de Proteção de Dados (ANPD).</li>
      </ul>
      <p>
        Na área <Link href="/conta">Minha conta</Link> você pode baixar uma cópia dos seus dados, corrigir cadastro e excluir a conta. Para outros pedidos, fale com{" "}
        {s.legal.privacyOfficer ? `${s.legal.privacyOfficer}, ` : ""}nosso canal de privacidade: <L v={c.email || (c.phone ? `WhatsApp ${c.phone}` : "")} label="E-mail de privacidade" />. Responderemos no prazo da lei.
      </p>

      <h2>8. Crianças e adolescentes</h2>
      <p>O cadastro e a compra são destinados a maiores de 18 anos ou a menores com autorização e acompanhamento dos responsáveis.</p>

      <h2>9. Alterações</h2>
      <p>Podemos atualizar esta política. A versão vigente e a data da última atualização ficam sempre nesta página.</p>
    </LegalPage>
  );
}
