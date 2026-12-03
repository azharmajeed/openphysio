import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, View } from "react-native";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { goals } from "../../lib/goals";
import { loadProfile } from "../../profile/db";
import { Changes } from "../../profile/ProfileScreen";
import { humanizeId, stagesFor, weekdayOptions } from "../../profile/model";

type Loaded = Awaited<ReturnType<typeof loadProfile>>;

const Line = ({ label, value }: { label: string; value: string }) => (
  <View className="gap-0.5">
    <Text variant="caption" className="text-muted-foreground">{label}</Text>
    <Text>{value}</Text>
  </View>
);

/** J1 step 15 and 16: the summary, the plan proposal (the same "See what changes" Profile shows) and the assessment offer. Lines are edited in Profile. */
export default function Summary() {
  const router = useRouter();
  const [l, setL] = useState<Loaded | null>(null);
  useFocusEffect(useCallback(() => void loadProfile().then(setL), []));
  if (!l) return null;
  const p = l.profile;
  const days = p.trainingDays.length ? weekdayOptions.filter((d) => p.trainingDays.includes(d.id as number)).map((d) => d.label).join(", ") : "Any day";
  return (
    <ScrollView className="bg-background" contentContainerClassName="gap-4 px-5 pb-8 pt-16">
      <Text variant="screen-title" className="pr-14">Your summary</Text>
      <Card className="gap-3 px-4 py-4">
        <Line label="Goals" value={p.goals.map((g) => goals.find((x) => x.id === g)?.label ?? humanizeId(g)).join(", ") || "None yet"} />
        <Line
          label="Injuries"
          value={
            l.injuries
              .map((i) => {
                const stage = stagesFor(i.bodyArea, i.injuryType).find((s) => s.id === i.stageId);
                return `${humanizeId(i.bodyArea)}${i.side ? `, ${i.side}` : ""}: ${stage ? `stage ${stage.order}` : "no stage chosen"}${i.irritability ? `, ${i.irritability} irritability` : ""}`;
              })
              .join("\n") || "None entered"
          }
        />
        <Line label="Training days" value={`${days}${p.sessionMinutes ? `, ${p.sessionMinutes} min` : ""}`} />
        <Line label="Kit" value={p.equipment.map(humanizeId).join(", ") || "None chosen"} />
        <Button variant="quiet" size="sm" onPress={() => router.replace("/(tabs)/profile")}>
          <Text>Edit in Profile</Text>
        </Button>
      </Card>
      <Changes saved={1} />
      <Card className="gap-2 px-4 py-4">
        <Text className="font-body-bold">Movement check: about 25 minutes</Text>
        <Text variant="muted">A short check of how you move, so the plan answers what was measured as well as your goals. It arrives in the next update; Today will offer it when it is ready.</Text>
      </Card>
      <Button size="xl" onPress={() => router.replace("/(tabs)")}>
        <Text>Done</Text>
      </Button>
    </ScrollView>
  );
}
