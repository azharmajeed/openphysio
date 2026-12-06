import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { hasStarted } from "../../onboarding/db";
import { goNext } from "../../onboarding/nav";

const STRIP = ["Safety", "Story", "Movement check", "Plan"];

/** Get a plan, step 1 (J1). Someone who already started is sent to where they stopped. */
export default function Start() {
  const router = useRouter();
  const [fresh, setFresh] = useState(false);
  useEffect(() => {
    void hasStarted().then((s) => (s ? goNext(router) : setFresh(true)));
  }, [router]);
  if (!fresh) return null;
  return (
    <ScrollView className="bg-background" contentContainerClassName="gap-4 px-5 pb-8 pt-16">
      <Text variant="screen-title" className="pr-14">Get a plan</Text>
      <Text variant="muted">A few safety questions, your story, a movement check, then a plan built around you. About 40 minutes; stop and come back any time, and you can make a plan before you finish.</Text>
      <View className="flex-row gap-2">
        {STRIP.map((s, n) => (
          <Card key={s} className="flex-1 items-center gap-1 px-1 py-3">
            <Text className="font-display-bold">{n + 1}</Text>
            <Text variant="caption" className="text-center">{s}</Text>
          </Card>
        ))}
      </View>
      <Button size="xl" onPress={() => router.push("/onboarding/privacy")}>
        <Text>Start</Text>
      </Button>
      <Button size="xl" variant="quiet" onPress={() => router.replace("/(tabs)")}>
        <Text>Not now</Text>
      </Button>
    </ScrollView>
  );
}
