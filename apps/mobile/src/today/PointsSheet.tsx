import { useRouter } from "expo-router";
import { View } from "react-native";
import type { PlayEvent } from "@openphysio/core";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { usePlay } from "../play/usePlay";

const WHAT: Record<PlayEvent, string> = {
  plannedSessionCompleted: "Planned session done",
  setLogged: "Set logged",
  painCheckAnswered: "Pain check answered",
  weeklyCheckIn: "Weekly check-in",
  unplannedSessionLogged: "Extra session logged",
};

/** What earned today's points, from the ledger (points are recomputed from logs, never stored). */
export function PointsSheet() {
  const router = useRouter();
  const play = usePlay();
  const rows = play?.ledgerToday ?? [];
  const total = rows.reduce((n, e) => n + e.points, 0);
  return (
    <View className="bg-background flex-1 gap-4 p-4">
      <Text variant="large">Today&apos;s points: {total}</Text>
      {rows.length === 0 && <Text variant="muted">Nothing earned yet. Log a set to start.</Text>}
      {rows.map((e) => (
        <View key={e.id} className="flex-row justify-between">
          <Text>{WHAT[e.event]}</Text>
          <Text variant="muted">+{e.points}</Text>
        </View>
      ))}
      <Button className="w-full" size="lg" onPress={() => router.back()}>
        <Text>Done</Text>
      </Button>
    </View>
  );
}
