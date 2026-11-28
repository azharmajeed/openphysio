import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { typeColors } from "../lib/plan";
import { buildWeek, type DaySession } from "./weekDays";

type Props = { start: string; today: string; sessions: DaySession[]; onDayPress?: (date: string) => void };

/** Seven days; one dot per session (filled = done, ring = planned) in the session-type colour. */
export function WeekStrip({ start, today, sessions, onDayPress }: Props) {
  const colorOf = typeColors(sessions.map((s) => s.type));
  return (
    <View className="flex-row justify-between">
      {buildWeek(start, today, sessions).map((d) => (
        <Pressable
          key={d.date}
          onPress={() => onDayPress?.(d.date)}
          accessibilityRole="button"
          accessibilityLabel={`${d.date}, ${d.sessions.length} sessions${d.isToday ? ", today" : ""}`}
          className={cn("min-h-12 min-w-11 items-center gap-1 rounded-lg px-1 py-1.5", d.isToday && "bg-accent")}
        >
          <Text variant="muted" className={cn("text-xs", d.isToday && "text-foreground font-semibold")}>{d.label}</Text>
          <Text className="text-sm">{Number(d.date.slice(8))}</Text>
          <View className="h-2 flex-row gap-0.5">
            {d.sessions.map((s, i) => {
              const color = colorOf(s.type);
              return <View key={i} className="size-2 rounded-full" style={s.status === "done" ? { backgroundColor: color } : { borderColor: color, borderWidth: 1.5 }} />;
            })}
          </View>
        </Pressable>
      ))}
    </View>
  );
}
