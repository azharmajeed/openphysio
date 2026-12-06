import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import { clearFlag, flagVideo, FLAG_REASONS, setHidden, useVideoState } from "@/media/flags";

const Btn = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Pressable onPress={onPress} accessibilityRole="button" className="min-h-11 justify-center px-2">
    <Text className="text-[12px] text-primary font-body-medium">{label}</Text>
  </Pressable>
);

/** Hide or flag the demo video (D-27); MediaFrame renders it under the frame whenever the exercise has a video. */
export function VideoControls({ exerciseId }: { exerciseId: string }) {
  const { isHidden, flag } = useVideoState(exerciseId);
  const [picking, setPicking] = useState(false);
  return (
    <View className="px-3 pb-1">
      <View className="flex-row flex-wrap items-center">
        {isHidden ? (
          <Btn label="Show video again" onPress={() => setHidden(exerciseId, false)} />
        ) : (
          <Btn label="Hide this video" onPress={() => setHidden(exerciseId, true)} />
        )}
        <Btn label={flag ? "Remove flag" : "Flag"} onPress={() => (flag ? clearFlag(exerciseId) : setPicking((p) => !p))} />
      </View>
      {picking && !flag ? (
        <View className="flex-row flex-wrap">
          {FLAG_REASONS.map((r) => (
            <Btn
              key={r.id}
              label={r.label}
              onPress={() => {
                flagVideo(exerciseId, r.id);
                setPicking(false);
              }}
            />
          ))}
        </View>
      ) : null}
      {flag ? <Text className="text-[11px] text-[#4A5A62]">Flagged: {FLAG_REASONS.find((r) => r.id === flag.reason)?.label}</Text> : null}
    </View>
  );
}
