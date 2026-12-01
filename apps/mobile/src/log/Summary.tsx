import { View } from "react-native";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { ADVICE } from "./Pain";

/** End of the session: sets done and the points the ledger gave it. After a pain stop, the stop advice stays on screen. */
export function Summary(p: { sets: number; points: number | null; painStop: boolean; onDone: () => void }) {
  return (
    <View className="bg-background flex-1 justify-between p-5 pb-8">
      <View className="gap-6 pt-12">
        <Text variant="screen-title">{p.painStop ? "Session ended" : "Session done"}</Text>
        {p.painStop && (
          <Text variant="body-large" className="text-stop">
            {ADVICE.stop_see_physio}
          </Text>
        )}
        <View className="flex-row gap-8">
          <View>
            <Text variant="metric">{p.sets}</Text>
            <Text variant="muted">{p.sets === 1 ? "set done" : "sets done"}</Text>
          </View>
          {p.points !== null && (
            <View>
              <Text variant="metric">{p.points}</Text>
              <Text variant="muted">{p.points === 1 ? "point" : "points"} earned</Text>
            </View>
          )}
        </View>
      </View>
      <Button size="xl" onPress={p.onDone}>
        <Text>Done</Text>
      </Button>
    </View>
  );
}
