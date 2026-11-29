import { useSyncExternalStore } from "react";
import { todayIST } from "@smile/shared";

const noopSubscribe = () => () => {};

/**
 * Today's date (IST) on the client, `null` during the build-time prerender.
 *
 * Pages are pre-rendered at BUILD time, so computing "today" during render
 * would bake in the build date and cause a hydration mismatch. This returns
 * null on the server and in the first client pass, then the real date.
 */
export function useToday(): string | null {
  return useSyncExternalStore(noopSubscribe, todayIST, () => null);
}
