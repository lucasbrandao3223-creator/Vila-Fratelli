import { LinkButton } from "@/components/ui/button";

export const metadata = { title: "Sem permissão", robots: { index: false } };

export default function NoPermission() {
  return (
    <main className="grid min-h-dvh place-items-center bg-cream-50 px-4 text-center">
      <div>
        <h1 className="text-3xl font-semibold text-ink-900">Acesso não permitido</h1>
        <p className="mt-2 text-ink-600">Seu perfil não tem permissão para esta área. Fale com um administrador.</p>
        <LinkButton href="/admin" className="mt-6">
          Voltar ao painel
        </LinkButton>
      </div>
    </main>
  );
}
