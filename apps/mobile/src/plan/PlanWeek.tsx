import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { buildWeek, type DaySession } from "../components/weekDays";
import { isMissed } from "./planView";

type Props = { start: string; today: string; selected: string | null; sessions: DaySession[]; colorOf: (type: string) => string; onSelect: (date: string) => void };

/** One week of the block: weekday, date, one dot per session (filled = done, ring = planned, faded ring = missed). */
export function PlanWeek({ start, today, selected, sessions, colorOf, onSelect }: Props) {
  return (
    <View className="flex-row justify-between">
      {buildWeek(start, today, sessions).map((d) => {
        const missed = isMissed(d.date, today, d.sessions);
        return (
          <Pressable
            key={d.date}
            onPress={() => onSelect(d.date)}
            accessibilityRole="button"
            accessibilityState={{ selected: d.date === selected }}
            accessibilityLabel={`${d.date}, ${d.sessions.length} sessions${d.isToday ? ", today" : ""}${missed ? ", missed" : ""}`}
            className={cn("min-h-14 min-w-11 items-center gap-1 rounded-lg border border-transparent px-1 py-1.5", d.isToday && "bg-accent", d.date === selected && "border-foreground")}
          >
            <Text variant="muted" className={cn("text-xs", d.isToday && "text-foreground font-semibold")}>{d.label}</Text>
            <Text className="text-sm">{Number(d.date.slice(8))}</Text>
            <View className={cn("h-2 flex-row gap-0.5", missed && "opacity-40")}>
              {d.sessions.map((s, i) => {
                const color = colorOf(s.type);
                return <View key={i} className="size-2 rounded-full" style={s.status === "done" ? { backgroundColor: color } : { borderColor: color, borderWidth: 1.5 }} />;
              })}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
