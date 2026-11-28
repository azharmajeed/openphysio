import { useRouter } from "expo-router";
import { View } from "react-native";
import type { PlayEvent } from "@openphysio/core";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { usePlay } from "../play/usePlay";
import { groupLedger } from "./todaySummary";

const WHAT: Record<PlayEvent, (n: number) => string> = {
  plannedSessionCompleted: (n) => (n > 1 ? `Planned sessions done ×${n}` : "Planned session done"),
  setLogged: (n) => (n > 1 ? `Sets logged ×${n}` : "Set logged"),
  painCheckAnswered: (n) => (n > 1 ? `Pain checks answered ×${n}` : "Pain check answered"),
  weeklyCheckIn: () => "Weekly check-in",
  unplannedSessionLogged: (n) => (n > 1 ? `Extra sessions logged ×${n}` : "Extra session logged"),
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
      {groupLedger(rows).map((g) => (
        <View key={g.event} className="flex-row justify-between">
          <Text>{WHAT[g.event as PlayEvent](g.count)}</Text>
          <Text variant="muted">+{g.points}</Text>
        </View>
      ))}
      <Button className="w-full" size="lg" onPress={() => router.back()}>
        <Text>Done</Text>
      </Button>
    </View>
  );
}
