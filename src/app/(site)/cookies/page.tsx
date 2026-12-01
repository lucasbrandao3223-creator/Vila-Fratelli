import type { Metadata } from "next";
import { getSettings } from "@/lib/services/settings";
import { CookiePreferencesButton } from "@/components/site/analytics";
import { buttonClass } from "@/components/ui/button";
import { LegalPage } from "../legal";

export const metadata: Metadata = { title: "Política de cookies", alternates: { canonical: "/cookies" } };

type Row = { name: string; who: string; purpose: string; duration: string };

export default async function CookiesPage() {
  const s = await getSettings();
  const essential: Row[] = [
    { name: "__Host-vf_session", who: "Vila Fratelli", purpose: "Mantém você conectado à sua conta (só existe se você fizer login).", duration: "Até sair da conta ou 30 dias" },
    { name: "vf_cart_v1 (armazenamento local)", who: "Vila Fratelli", purpose: "Guarda os itens do carrinho no seu navegador.", duration: "Até esvaziar o carrinho ou concluir o pedido" },
    { name: "vf_consent_v2 (armazenamento local)", who: "Vila Fratelli", purpose: "Lembra a sua escolha sobre cookies.", duration: "Até você limpar os dados do navegador" },
    { name: "vf_chat_v1 (armazenamento da sessão)", who: "Vila Fratelli", purpose: "Mantém a conversa do chat “Dúvidas?” enquanto a aba está aberta.", duration: "Até fechar a aba" },
  ];
  const optional: (Row & { category: string })[] = [];
  if (s.analytics.ga4Id || s.analytics.gtmId)
    optional.push({ category: "Medição", name: "_ga, _ga_*", who: "Google (Analytics / Tag Manager)", purpose: "Conta visitas e páginas mais vistas, de forma estatística.", duration: "Até 2 anos" });
  if (s.analytics.metaPixelId)
    optional.push({ category: "Publicidade", name: "_fbp", who: "Meta (Facebook / Instagram)", purpose: "Mede o resultado de anúncios e permite mostrar anúncios da pizzaria.", duration: "Até 3 meses" });

  const table = (rows: (Row & { category?: string })[]) => (
    <div className="mb-6 overflow-x-auto rounded-2xl border border-ink-200" tabIndex={0} role="region" aria-label="Tabela de cookies (role para os lados se precisar)">
      <table className="w-full min-w-[34rem] text-left text-sm">
        <thead className="bg-cream-50 text-ink-900">
          <tr>
            <th scope="col" className="px-3 py-2">Nome</th>
            <th scope="col" className="px-3 py-2">De quem</th>
            <th scope="col" className="px-3 py-2">Para que serve</th>
            <th scope="col" className="px-3 py-2">Duração</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-200/70 text-ink-700">
          {rows.map((r) => (
            <tr key={r.name}>
              <td className="px-3 py-2 font-mono text-xs">{r.name}</td>
              <td className="px-3 py-2">{r.who}</td>
              <td className="px-3 py-2">
                {r.category && <strong>{r.category}: </strong>}
                {r.purpose}
              </td>
              <td className="px-3 py-2">{r.duration}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <LegalPage eyebrow="Transparência" title="Política de cookies" current="/cookies" s={s}>
      <p>
        Cookies e armazenamento local são pequenos arquivos que o site guarda no seu navegador. Usamos o mínimo necessário para o site funcionar. Ferramentas de medição ou publicidade só são ativadas
        se você aceitar, e você pode mudar de ideia a qualquer momento.
      </p>
      <h2>Essenciais (sempre ativos)</h2>
      <p>Sem eles, o carrinho e o login não funcionam. Por isso não dependem de consentimento (LGPD, art. 7º, V e IX).</p>
      {table(essential)}
      <h2>Opcionais (só com a sua permissão)</h2>
      {optional.length ? (
        <>
          <p>Só são carregados depois que você aceita no aviso de cookies. Recusar não muda nada no funcionamento do site.</p>
          {table(optional)}
          <CookiePreferencesButton className={buttonClass("secondary", "sm")} />
        </>
      ) : (
        <p>No momento, o site não usa nenhum cookie de medição ou publicidade. Se isso mudar, você verá um aviso pedindo sua permissão antes.</p>
      )}
      <h2>Como apagar</h2>
      <p>Você também pode apagar cookies e dados do site nas configurações do seu navegador. Ao apagar, o carrinho é esvaziado e você precisará entrar na conta de novo.</p>
    </LegalPage>
  );
}
