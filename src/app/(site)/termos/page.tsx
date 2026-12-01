import type { Metadata } from "next";
import Link from "next/link";
import { getSettings } from "@/lib/services/settings";
import { L, LegalPage, companyOf } from "../legal";

export const metadata: Metadata = { title: "Termos de uso", alternates: { canonical: "/termos" } };

export default async function TermsPage() {
  const s = await getSettings();
  const c = companyOf(s);
  return (
    <LegalPage eyebrow="Regras claras" title="Termos de uso" current="/termos" s={s}>
      <p>
        Estes termos regulam o uso do site e do sistema de pedidos da {s.store.name}, operada por <L v={c.name} label="Razão social" /> (CNPJ <L v={c.cnpj} label="CNPJ" />), com endereço em{" "}
        <L v={c.address} label="Endereço" />. Ao fazer um pedido, você concorda com estes termos e com a <Link href="/privacidade">Política de privacidade</Link>. Eles não afastam nenhum direito
        previsto no Código de Defesa do Consumidor (Lei nº 8.078/1990).
      </p>

      <h2>1. Pedidos</h2>
      <p>
        O pedido é registrado quando você o confirma no checkout e recebe um número. Antes de confirmar, o site mostra o resumo com itens, valores, taxa de entrega, descontos e total. A pizzaria pode
        recusar ou cancelar um pedido em caso de produto indisponível, endereço fora da área de entrega, dados incorretos ou suspeita de fraude, avisando o cliente e devolvendo qualquer valor já pago.
      </p>

      <h2>2. Preços, promoções e imagens</h2>
      <p>
        Os preços são exibidos em reais, com o total calculado no momento do pedido (incluindo promoções vigentes, taxa de entrega e cupons válidos). Promoções e cupons têm as regras e a validade
        informadas em cada campanha. As fotos dos produtos são ilustrativas: a apresentação pode variar, mas os ingredientes seguem a descrição do cardápio.
      </p>

      <h2>3. Alergias e restrições</h2>
      <p>
        As descrições informam os ingredientes principais. Nossa cozinha manipula trigo (glúten), leite e outros ingredientes que podem causar alergia, e pode haver contato cruzado entre eles. Se você tem alergia ou restrição
        alimentar, fale com a pizzaria antes de pedir.
      </p>

      {s.legal.sellsAlcohol && (
        <>
          <h2>4. Bebidas alcoólicas</h2>
          <p>
            <strong>Venda de bebidas alcoólicas proibida para menores de 18 anos</strong> (Estatuto da Criança e do Adolescente, art. 243). O entregador pode pedir documento com foto e não entregará
            bebidas alcoólicas a menores. Se beber, não dirija.
          </p>
        </>
      )}

      <h2>{s.legal.sellsAlcohol ? 5 : 4}. Entrega e retirada</h2>
      <p>
        Os prazos informados são estimativas e podem variar com a demanda, o clima e o trânsito. Confira o endereço antes de confirmar. Na retirada, o pedido fica disponível no endereço da loja. Você
        pode acompanhar cada etapa na página do pedido.
      </p>

      <h2>{s.legal.sellsAlcohol ? 6 : 5}. Pagamento</h2>
      <p>
        As formas de pagamento disponíveis aparecem no checkout. Pagamentos via Pix vão direto para a conta da pizzaria. Pagamentos online são processados pelo provedor integrado, que segue suas próprias
        regras de segurança.
      </p>

      <h2>{s.legal.sellsAlcohol ? 7 : 6}. Cancelamentos, trocas e reembolsos</h2>
      <p>
        As regras estão na página <Link href="/reembolso">Trocas, cancelamentos e reembolsos</Link>.
      </p>

      <h2>{s.legal.sellsAlcohol ? 8 : 7}. Conta, cupons e fidelidade</h2>
      <p>
        Você é responsável pela veracidade dos dados e pela guarda da sua senha. Pontos de fidelidade são creditados após a entrega, têm a validade informada no programa e não podem ser trocados por
        dinheiro. Contas usadas de forma fraudulenta ou abusiva podem ser suspensas.
      </p>

      <h2>{s.legal.sellsAlcohol ? 9 : 8}. Avaliações</h2>
      <p>
        Só quem recebeu um pedido pode avaliá-lo, e cada pedido pode ser avaliado uma vez. Publicamos avaliações positivas e negativas; removemos apenas conteúdo ofensivo, discriminatório, com dados
        pessoais ou que não tenha relação com o pedido. Não publicamos avaliações escritas pela própria empresa.
      </p>

      <h2>{s.legal.sellsAlcohol ? 10 : 9}. Atendimento e foro</h2>
      <p>
        Dúvidas, reclamações e pedidos: <L v={[c.phone, c.contactEmail].filter(Boolean).join(" · ")} label="Telefone ou e-mail de atendimento" />. Fica eleito o foro do domicílio do consumidor
        para resolver qualquer questão, conforme o Código de Defesa do Consumidor.
      </p>
    </LegalPage>
  );
}
