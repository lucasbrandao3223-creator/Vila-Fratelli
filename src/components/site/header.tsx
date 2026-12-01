import { getSettings } from "@/lib/services/settings";
import { getCurrentUser } from "@/lib/auth/session";
import { getStoreStatus } from "@/lib/services/store";
import { getCatalog } from "@/lib/services/catalog";
import { HeaderClient } from "./header-client";

export async function SiteHeader() {
  const [s, user, status, catalog] = await Promise.all([getSettings(), getCurrentUser(), getStoreStatus(), getCatalog()]);
  // sem promoção ativa, o link "Promoções" sai do menu (evita página vazia)
  return <HeaderClient logoUrl={s.store.logoUrl || undefined} userName={user?.name.split(" ")[0] ?? null} storeOpen={status.open} showPromos={catalog.activePromotions.length > 0} />;
}
