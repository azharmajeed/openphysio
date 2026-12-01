import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import { formatDose, type Dose } from "./dose";

type Props = Dose & { onEdit?: () => void };

const box = "bg-muted h-11 min-w-[84px] items-center justify-center rounded-lg px-3";

/** `3 × 10`, `3 × 30 s`, `20 min`. A button when onEdit is given, display only otherwise. */
export function DosePill({ onEdit, ...dose }: Props) {
  const text = formatDose(dose);
  const body = <Text className="font-display text-[22px] leading-[44px]">{text}</Text>;
  return onEdit ? (
    <Pressable onPress={onEdit} className={`${box} active:opacity-70`} accessibilityRole="button" accessibilityLabel={`${text}. Edit dose`}>
      {body}
    </Pressable>
  ) : (
    <View className={box} accessible accessibilityLabel={text}>
      {body}
    </View>
  );
}
