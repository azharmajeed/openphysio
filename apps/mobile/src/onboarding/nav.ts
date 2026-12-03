import type { useRouter } from "expo-router";
import { whereNext } from "./db";

/** Goes to wherever the person should be next (open stop, next question, next history step, summary). */
export async function goNext(router: ReturnType<typeof useRouter>) {
  const w = await whereNext();
  router.replace(w.to === "stop" ? `/onboarding/stop?item=${w.itemId}` : `/onboarding/${w.to}`);
}
