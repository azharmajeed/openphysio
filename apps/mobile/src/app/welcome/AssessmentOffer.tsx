import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { getPath, setPath } from "./db";

/** A quiet offer for people on the free route; nothing is locked either way. Opens the profile form until the assessment (A13) exists. */
export function AssessmentOffer() {
  const router = useRouter();
  const [free, setFree] = useState(false);
  useFocusEffect(
    useCallback(() => {
      void getPath().then((p) => setFree(p === "free"));
    }, []),
  );
  if (!free) return null;
  return (
    <Card className="items-start gap-2 px-4 py-4">
      <Text className="font-body-bold">Want a plan too?</Text>
      <Text variant="muted">Answer a few questions about you and any injury, and get a plan from an assessment.</Text>
      <Button variant="outline" size="sm" onPress={() => void setPath("plan").then(() => router.push("/(tabs)/profile"))}>
        <Text>Get a plan from an assessment</Text>
      </Button>
    </Card>
  );
}
