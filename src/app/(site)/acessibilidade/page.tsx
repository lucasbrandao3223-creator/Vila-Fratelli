import type { Metadata } from "next";
import { getSettings } from "@/lib/services/settings";
import { L, LegalPage, companyOf } from "../legal";

export const metadata: Metadata = { title: "Acessibilidade", alternates: { canonical: "/acessibilidade" } };

export default async function AccessibilityPage() {
  const s = await getSettings();
  const c = companyOf(s);
  return (
    <LegalPage eyebrow="Para todas as pessoas" title="Acessibilidade" current="/acessibilidade" s={s}>
      <p>
        Queremos que qualquer pessoa consiga ver o cardápio e fazer um pedido, inclusive quem usa leitor de tela, navega só pelo teclado ou tem baixa visão. O site segue as diretrizes internacionais de
        acessibilidade (WCAG 2.1, nível AA) e a Lei Brasileira de Inclusão (Lei nº 13.146/2015).
      </p>
      <h2>O que já fizemos</h2>
      <ul>
        <li>Todo o site funciona pelo teclado (Tab, Enter, Esc), com indicação visível de onde está o foco, e há um atalho “Pular para o conteúdo”.</li>
        <li>Imagens que trazem informação têm texto alternativo. Fotos repetidas ao lado do nome do produto e ícones decorativos são ignorados pelos leitores de tela, para não repetir a leitura.</li>
        <li>Botões e links têm nomes claros, e campos de formulário têm rótulos e mensagens de erro descritivas.</li>
        <li>Cores com contraste suficiente para leitura, e informação que não depende só da cor (ex.: status do pedido também em texto).</li>
        <li>Textos podem ser ampliados pelo navegador sem quebrar a página, e o site funciona em celulares e computadores.</li>
        <li>Animações são reduzidas para quem ativa essa preferência no sistema.</li>
        <li>Testamos as páginas principais com ferramentas automáticas de verificação de acessibilidade.</li>
      </ul>
      <h2>Encontrou alguma barreira?</h2>
      <p>
        Se algo dificultar o seu pedido, conte para a gente pelo <L v={[c.phone, c.contactEmail].filter(Boolean).join(" ou ")} label="Telefone ou e-mail de atendimento" />. Você também pode fazer o
        pedido diretamente por esses canais enquanto corrigimos o problema.
      </p>
    </LegalPage>
  );
}
