import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import type { AdaptResult } from "@openphysio/core";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { PLANNING_PAUSED } from "../lib/planlock";
import { applyNextWeek, markReviewed, proposeNextWeek, recordCheckIn } from "../lib/adaptdb";
import { ymd } from "../lib/plan";

const LABEL = { regress: "Easier", progress: "Step up", remove: "Removed", lower_intensity: "Lighter", keep: "Note", swap: "Swap", volume: "Volume", move: "Moved" } as const;

export default function CheckIn() {
  const router = useRouter();
  const [r, setR] = useState<AdaptResult | null>(null);
  const [paused, setPaused] = useState(false);
  useEffect(() => void proposeNextWeek().then(setR, () => setPaused(true)), []);
  if (paused) return <Text className="p-5">{PLANNING_PAUSED}</Text>;
  if (!r) return null;
  const done = async (apply: boolean) => {
    if (apply) await applyNextWeek(r);
    else if (r.week) markReviewed(r.week.next.start);
    recordCheckIn(ymd(new Date()));
    router.back();
  };
  return (
    <ScrollView className="bg-background" contentContainerClassName="gap-3 px-5 pb-8 pt-4">
      <Text variant="title">Next week, adjusted for this week</Text>
      {r.changes.length === 0 && <Text>Nothing to change. Next week stays as planned.</Text>}
      <View>
        {r.changes.map((c, n) => (
          <View key={n} className="gap-0.5 border-t border-border py-3">
            <Text className="font-body-bold">
              {LABEL[c.kind]}: {c.from}
              {c.kind !== "keep" && ` → ${c.to}`}
            </Text>
            <Text>{c.reason}</Text>
            {c.flag && <Text className="font-body-medium text-stop">Please get this checked by a physio.</Text>}
            {c.grade && <Text variant="caption" className="text-muted-foreground">Evidence grade {c.grade}, {c.sourceIds?.join(", ")}</Text>}
          </View>
        ))}
      </View>
      <Button size="xl" onPress={() => void done(true)}>
        <Text>Apply changes</Text>
      </Button>
      <Button size="xl" variant="quiet" onPress={() => void done(false)}>
        <Text>Keep next week as planned</Text>
      </Button>
    </ScrollView>
  );
}
