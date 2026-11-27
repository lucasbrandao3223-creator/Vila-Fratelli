import { getSettings } from "@/lib/services/settings";
import { getCurrentUser } from "@/lib/auth/session";
import { getStoreStatus } from "@/lib/services/store";
import { HeaderClient } from "./header-client";

export async function SiteHeader() {
  const [s, user, status] = await Promise.all([getSettings(), getCurrentUser(), getStoreStatus()]);
  return <HeaderClient logoUrl={s.store.logoUrl || undefined} userName={user?.name.split(" ")[0] ?? null} storeOpen={status.open} />;
}
