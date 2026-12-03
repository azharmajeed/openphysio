import type { ReactNode } from "react";
import { View } from "react-native";
import { Text } from "@/components/ui/text";

/** A labelled field. The right-hand slot is where the mic goes (VC1 fills it). */
export function Field({ label, hint, mic, children }: { label: string; hint?: string; mic?: ReactNode; children: ReactNode }) {
  return (
    <View className="gap-2">
      <View className="min-h-6 flex-row items-center justify-between">
        <Text className="font-body-bold">{label}</Text>
        {mic}
      </View>
      {hint ? <Text variant="caption" className="text-muted-foreground">{hint}</Text> : null}
      {children}
    </View>
  );
}
