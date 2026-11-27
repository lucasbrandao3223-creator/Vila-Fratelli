import type { Metadata } from "next";
import { TrackForm } from "./track-form";

export const metadata: Metadata = { title: "Acompanhar pedido", description: "Consulte o andamento do seu pedido na Vila Fratelli." };

export default function TrackPage() {
  return (
    <div className="container-page max-w-lg pt-12 pb-10">
      <p className="eyebrow">Acompanhar</p>
      <h1 className="mt-3 text-4xl font-semibold text-ink-900">Onde está meu pedido?</h1>
      <p className="mt-3 text-ink-600">Informe o número do pedido e o telefone usado na compra.</p>
      <TrackForm />
    </div>
  );
}
