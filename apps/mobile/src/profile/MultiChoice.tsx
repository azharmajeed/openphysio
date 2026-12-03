import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { toggle } from "./model";

/** Chips where any number can be on (days, kit). Same look as Choice. */
export function MultiChoice<T extends string | number>({ options, value, onChange, label }: { options: { id: T; label: string }[]; value: readonly T[]; onChange: (v: T[]) => void; label?: string }) {
  return (
    <View accessibilityLabel={label} className="flex-row flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o.id);
        return (
          <Pressable
            key={o.id}
            onPress={() => onChange(toggle(value, o.id))}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            className={cn("h-11 min-w-11 items-center justify-center rounded-chip border px-3", on ? "border-primary bg-primary" : "border-border bg-card active:bg-muted")}>
            <Text className={cn("text-[15px]", on ? "font-body-bold text-primary-foreground" : "")}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
