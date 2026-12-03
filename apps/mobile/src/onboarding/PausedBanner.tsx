import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { lockedNow } from "../lib/planlockdb";

/** True while a safety stop is open (app-made planning is closed and planned sessions are not offered). */
export function usePlanPaused() {
  const [paused, setPaused] = useState(false);
  useFocusEffect(useCallback(() => void lockedNow().then((l) => setPaused(l.length > 0)), []));
  return paused;
}

/** Shown on screens that make or run plans while a stop is open; nothing shows otherwise. */
export function PausedBanner() {
  const router = useRouter();
  if (!usePlanPaused()) return null;
  return (
    <Card className="items-start gap-2 border-stop px-4 py-4">
      <Text className="font-body-bold text-stop">Planning is paused</Text>
      <Text variant="muted">A safety answer needs a check by a doctor or physio first. Logging and your own routines still work.</Text>
      <Button size="sm" variant="outline" onPress={() => router.push("/onboarding")}>
        <Text>Review and record clearance</Text>
      </Button>
    </Card>
  );
}
