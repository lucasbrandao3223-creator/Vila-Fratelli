"use client";
import { useState } from "react";
import { NeighborhoodPicker, type PickerNeighborhood } from "@/components/site/neighborhood-picker";

/** Consulta rápida: "vocês entregam no meu bairro? quanto é a taxa?" */
export function DeliveryLookup({ neighborhoods, whatsapp, pickupEnabled }: { neighborhoods: PickerNeighborhood[]; whatsapp?: string; pickupEnabled: boolean }) {
  const [id, setId] = useState<string | undefined>();
  return (
    <div className="rounded-3xl border border-ink-200/70 bg-paper p-5 shadow-soft sm:p-6">
      <label htmlFor="consulta-bairro" className="font-display text-xl font-semibold text-ink-900">
        Entregamos no seu bairro?
      </label>
      <p className="mt-1 mb-3 text-sm text-ink-600">Digite o nome do bairro para ver a taxa e o prazo.</p>
      <NeighborhoodPicker id="consulta-bairro" neighborhoods={neighborhoods} value={id} onChange={setId} whatsapp={whatsapp} pickupEnabled={pickupEnabled} />
    </div>
  );
}
