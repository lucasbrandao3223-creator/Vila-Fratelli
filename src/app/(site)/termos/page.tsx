import type { Metadata } from "next";
import { getSettings } from "@/lib/services/settings";
import { L, companyOf } from "../legal";

export const metadata: Metadata = { title: "Termos de uso", alternates: { canonical: "/termos" } };

export default async function TermsPage() {
  const s = await getSettings();
  const c = companyOf(s);
  return (
    <article className="container-page max-w-3xl pt-8 pb-10 md:pt-12">
      <p className="eyebrow">Regras claras</p>
      <h1 className="mt-3 text-4xl font-semibold text-ink-900">Termos de uso</h1>
      <div className="prose-vf mt-8">
        <p>
          Estes termos regulam o uso do site e do sistema de pedidos da Vila Fratelli Pizzaria, operada por <L v={c.name} label="Razão social" /> (CNPJ <L v={c.cnpj} label="CNPJ" />).
        </p>
        <h2>1. Pedidos</h2>
        <p>O pedido é registrado quando você o confirma no checkout e recebe um número. A pizzaria pode recusar ou cancelar pedidos em caso de indisponibilidade de produtos, endereço fora da área de entrega, dados incorretos ou suspeita de fraude, comunicando o cliente.</p>
        <h2>2. Preços e promoções</h2>
        <p>Os preços exibidos são calculados pelo sistema no momento do pedido, incluindo promoções vigentes, taxa de entrega e cupons válidos. Imagens dos produtos são ilustrativas.</p>
        <h2>3. Cupons e fidelidade</h2>
        <p>Cupons e pontos seguem as regras informadas em cada campanha (validade, valor mínimo, limite de uso). Pontos são creditados após a entrega do pedido e não podem ser convertidos em dinheiro.</p>
        <h2>4. Entrega e retirada</h2>
        <p>Os prazos informados são estimativas e podem variar conforme demanda, clima e trânsito. Na retirada, o pedido deve ser retirado no endereço da loja.</p>
        <h2>5. Pagamento</h2>
        <p>As formas de pagamento disponíveis são exibidas no checkout. Pagamentos via Pix são conferidos pela pizzaria; pagamentos online são processados pelo provedor integrado.</p>
        <h2>6. Cancelamentos</h2>
        <p>Pedidos ainda não preparados podem ser cancelados entrando em contato com a pizzaria. Problemas com o pedido devem ser comunicados o quanto antes pelos canais de atendimento.</p>
        <h2>7. Conta</h2>
        <p>Você é responsável pela veracidade dos dados e pela guarda da sua senha. Contas usadas de forma abusiva podem ser suspensas.</p>
        <h2>8. Contato</h2>
        <p>Dúvidas sobre estes termos: <L v={c.email} label="E-mail de contato" />.</p>
      </div>
    </article>
  );
}
