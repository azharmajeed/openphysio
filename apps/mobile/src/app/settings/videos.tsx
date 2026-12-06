import { ScrollView, View } from "react-native";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { clearFlag, FLAG_REASONS, setHidden, useVideoState } from "@/media/flags";

export default function FlaggedVideos() {
  const { hidden, flags } = useVideoState();
  const ids = [...new Set([...flags.map((f) => f.exerciseId), ...hidden])].sort();
  return (
    <ScrollView className="bg-background" contentContainerClassName="gap-3 px-5 pb-8 pt-4">
      <Text variant="muted">Videos you hid or flagged. They are stored on this phone only.</Text>
      {ids.length === 0 ? <Text>No flagged or hidden videos.</Text> : null}
      {ids.map((id) => {
        const f = flags.find((x) => x.exerciseId === id);
        const isHidden = hidden.includes(id);
        const status = [isHidden ? "Hidden" : null, f ? `Flagged: ${FLAG_REASONS.find((r) => r.id === f.reason)?.label} (${f.at})` : null];
        return (
          <View key={id} className="gap-1 rounded-lg border border-border p-3">
            <Text className="font-body-medium">{id.replaceAll("_", " ")}</Text>
            <Text variant="muted">{status.filter(Boolean).join(" · ")}</Text>
            <View className="flex-row gap-2">
              {isHidden ? (
                <Button variant="quiet" onPress={() => setHidden(id, false)}>
                  <Text>Show video again</Text>
                </Button>
              ) : null}
              {f ? (
                <Button variant="quiet" onPress={() => clearFlag(id)}>
                  <Text>Remove flag</Text>
                </Button>
              ) : null}
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}
