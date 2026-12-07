import type { Metadata } from "next";
import Link from "next/link";
import { getSettings } from "@/lib/services/settings";
import { L, LegalPage, companyOf } from "../legal";

export const metadata: Metadata = { title: "Trocas, cancelamentos e reembolsos", alternates: { canonical: "/reembolso" } };

export default async function RefundPage() {
  const s = await getSettings();
  const c = companyOf(s);
  const contact = [c.phone && `WhatsApp/telefone ${c.phone}`, c.contactEmail && `e-mail ${c.contactEmail}`].filter(Boolean).join(" ou ");
  return (
    <LegalPage eyebrow="Seus direitos" title="Trocas, cancelamentos e reembolsos" current="/reembolso" s={s}>
      <p>
        Queremos que seu pedido chegue certo. Se algo der errado, estas são as regras — elas seguem o Código de Defesa do Consumidor (Lei nº 8.078/1990) e não limitam nenhum direito previsto nele.
      </p>

      <h2>1. Como falar com a gente</h2>
      <p>
        Pelo <L v={contact} label="WhatsApp, telefone ou e-mail de atendimento" />, informando o número do pedido (está na página de <Link href="/acompanhar">acompanhamento</Link>).
      </p>

      <h2>2. Cancelar um pedido</h2>
      <ul>
        <li>
          <strong>Antes de entrar em preparo:</strong> você pode cancelar sem custo. Fale com a pizzaria o quanto antes — você vê a etapa atual na página do pedido.
        </li>
        <li>
          <strong>Depois que entrou em preparo:</strong> o pedido é feito especialmente para você e, por ser perecível, não pode ser revendido. Por isso, o cancelamento sem motivo pode não ser possível
          a partir desse momento. Isso não vale para os casos dos itens 3 e 4, em que você tem direito à solução.
        </li>
        <li>
          <strong>Cancelado pela pizzaria</strong> (falta de produto, endereço fora da área, loja fechada etc.): devolvemos 100% do valor pago.
        </li>
      </ul>

      <h2>3. Pedido errado, incompleto ou com problema</h2>
      <p>
        Se faltar item, vier item diferente do pedido ou o produto chegar com problema de qualidade, avise a pizzaria. Se possível, mande uma foto: isso ajuda a resolver mais rápido. Você pode escolher
        entre:
      </p>
      <ul>
        <li>receber o item correto (sem custo de nova entrega);</li>
        <li>receber de volta o valor do item ou do pedido; ou</li>
        <li>um desconto proporcional ao problema.</li>
      </ul>
      <p>Recomendamos avisar assim que receber o pedido. Ainda assim, seu direito de reclamar segue os prazos do Código de Defesa do Consumidor (art. 26).</p>

      <h2>4. Atraso ou pedido não entregue</h2>
      <p>Se o pedido não for entregue, devolvemos o valor integral. Em caso de atraso muito acima do previsto, você pode recusar o pedido e receber o valor de volta.</p>

      <h2>5. Como é feito o reembolso</h2>
      <ul>
        <li>
          <strong>Pix:</strong> devolvido por Pix para a mesma conta que pagou.
        </li>
        <li>
          <strong>Pagamento online:</strong> estorno pelo provedor de pagamento. No cartão de crédito, o valor aparece na fatura conforme o prazo do banco emissor.
        </li>
        <li>
          <strong>Dinheiro ou cartão na entrega:</strong> devolução por Pix, em dinheiro ou estorno no cartão, como você preferir.
        </li>
      </ul>
      <p>
        {s.legal.refundDays
          ? `Prazo para a pizzaria fazer a devolução: até ${s.legal.refundDays} dia${s.legal.refundDays > 1 ? "s" : ""} depois de confirmado o problema.`
          : "A pizzaria faz a devolução assim que o problema for confirmado, pelo mesmo canal combinado com você."}
      </p>

      <h2>6. Cupons e pontos</h2>
      <p>Se o pedido for cancelado, o cupom usado volta a ficar disponível (quando ainda estiver dentro da validade) e os pontos de fidelidade usados ou ganhos no pedido são ajustados.</p>

      <h2>7. Se não resolvermos</h2>
      <p>
        Se não ficar satisfeito com a solução, você pode registrar reclamação no Procon da sua cidade ou na plataforma pública <a href="https://www.consumidor.gov.br" target="_blank" rel="noopener noreferrer">consumidor.gov.br</a>.
      </p>
    </LegalPage>
  );
}
