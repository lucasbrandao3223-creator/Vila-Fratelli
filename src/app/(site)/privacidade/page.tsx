import type { Metadata } from "next";
import { getSettings } from "@/lib/services/settings";
import { L, companyOf } from "../legal";

export const metadata: Metadata = { title: "Política de privacidade", alternates: { canonical: "/privacidade" } };

export default async function PrivacyPage() {
  const s = await getSettings();
  const c = companyOf(s);
  return (
    <article className="container-page max-w-3xl pt-8 pb-10 md:pt-12">
      <p className="eyebrow">Transparência</p>
      <h1 className="mt-3 text-4xl font-semibold text-ink-900">Política de privacidade</h1>
      <div className="prose-vf mt-8">
        <p>
          Esta política explica como <L v={c.name} label="Razão social" /> (CNPJ <L v={c.cnpj} label="CNPJ" />), responsável pela Vila Fratelli Pizzaria, trata seus dados pessoais, em conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018 — LGPD).
        </p>
        <h2>1. Dados que coletamos</h2>
        <ul>
          <li>Identificação e contato: nome, telefone e e-mail.</li>
          <li>Entrega: endereço, bairro, complemento e ponto de referência.</li>
          <li>Pedidos: itens, valores, forma de pagamento escolhida e histórico de status.</li>
          <li>Conta (opcional): senha armazenada de forma irreversível (hash), endereços salvos, favoritos, preferências e pontos de fidelidade.</li>
          <li>Navegação: dados técnicos mínimos para segurança (como endereço IP para limitar tentativas de acesso). Ferramentas de medição só são ativadas com seu consentimento.</li>
        </ul>
        <p>Não armazenamos dados de cartão. Pagamentos online são processados diretamente pelo provedor de pagamento.</p>
        <h2>2. Para que usamos</h2>
        <ul>
          <li>Preparar, entregar e acompanhar seus pedidos (execução de contrato).</li>
          <li>Comunicar o andamento do pedido por WhatsApp ou e-mail.</li>
          <li>Manter sua conta, endereços e programa de fidelidade.</li>
          <li>Prevenir fraudes e garantir a segurança da plataforma (legítimo interesse).</li>
          <li>Enviar promoções, somente se você autorizar (consentimento, revogável a qualquer momento).</li>
          <li>Cumprir obrigações legais e fiscais.</li>
        </ul>
        <h2>3. Compartilhamento</h2>
        <p>Compartilhamos dados apenas com quem precisa deles para executar o serviço: entregadores, provedor de pagamento, serviços de e-mail/mensagens e hospedagem. Não vendemos seus dados.</p>
        <h2>4. Armazenamento e segurança</h2>
        <p>Usamos conexões criptografadas (HTTPS), senhas com hash, controle de acesso por perfil no painel administrativo, registro de atividades e cópias de segurança. Os dados de pedidos são mantidos pelo prazo exigido pela legislação fiscal.</p>
        <h2>5. Cookies</h2>
        <p>Usamos armazenamento essencial para o carrinho e a sessão de login. Cookies de medição e publicidade só são carregados após o seu aceite no aviso exibido no site.</p>
        <h2>6. Seus direitos</h2>
        <p>Você pode confirmar a existência de tratamento, acessar, corrigir, solicitar portabilidade, anonimização ou exclusão dos seus dados e revogar consentimentos. Na área “Minha conta” é possível baixar seus dados e excluir a conta. Para outras solicitações, escreva para <L v={c.email} label="E-mail de privacidade" />.</p>
        <h2>7. Alterações</h2>
        <p>Esta política pode ser atualizada. A versão vigente estará sempre disponível nesta página.</p>
      </div>
    </article>
  );
}
