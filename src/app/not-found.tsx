import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { NotFoundContent } from "@/components/site/not-found-content";

export const metadata = { title: "Página não encontrada" };

export default function NotFound() {
  return (
    <>
      <header className="container-page flex h-[4.5rem] items-center">
        <Link href="/" aria-label="Vila Fratelli — página inicial">
          <Logo />
        </Link>
      </header>
      <main id="conteudo">
        <NotFoundContent />
      </main>
    </>
  );
}
