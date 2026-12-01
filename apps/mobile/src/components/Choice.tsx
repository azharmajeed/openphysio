import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";

type Props<T extends string | number> = {
  options: { id: T; label: string }[];
  value: T | null;
  onChange: (id: T) => void;
  /** Screen-reader group name. */
  label?: string;
};

/** A wrapping row of single-select chips (score, kind, area, effort). Selected chip is filled with the primary colour. */
export function Choice<T extends string | number>({ options, value, onChange, label }: Props<T>) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} className="flex-row flex-wrap gap-2">
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable
            key={o.id}
            onPress={() => onChange(o.id)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            className={cn("h-11 min-w-11 items-center justify-center rounded-chip border px-3", on ? "border-primary bg-primary" : "border-border bg-card active:bg-muted")}>
            <Text className={cn("text-[15px]", on ? "font-body-bold text-primary-foreground" : "")}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
