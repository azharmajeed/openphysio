import { getExercise } from "@openphysio/catalog";
import type { PlanItem } from "@openphysio/core";
import { ChevronDown, ChevronUp, Play } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { describeItem, plural, typeColors } from "../lib/plan";
import type { Planned } from "../lib/plandb";

const Line = ({ i }: { i: PlanItem }) => (
  <View className="flex-row items-center gap-2">
    <Text className="flex-1 text-sm">
      {getExercise(i.exerciseId)?.name ?? i.exerciseId}: {describeItem(i)}
    </Text>
    {/* D-8: no clips yet, just the flag */}
    <Badge variant="outline">
      <Text>Film it</Text>
    </Badge>
  </View>
);

type Props = { s: Planned; color?: string; onStart?: () => void; collapsible?: boolean };

/** One planned session: a compact header, and (open) the warm-up then the exercises with targets. `collapsible` starts closed and toggles on tap. */
export function SessionCard({ s, color = typeColors([s.type])(s.type), onStart, collapsible }: Props) {
  const [open, setOpen] = useState(!collapsible);
  const notes = s.items.map((i) => i.notes).filter(Boolean);
  return (
    <Card className="gap-0 overflow-hidden border-l-4 py-0" style={{ borderLeftColor: color }}>
      <Pressable
        disabled={!collapsible}
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        className="flex-row items-center gap-3 px-4 py-3"
      >
        <View className="flex-1 gap-1">
          <Badge variant={s.status === "done" ? "secondary" : "outline"} className="self-start">
            <Text>{s.status === "done" ? "Done" : s.type.replace(/_/g, " ")}</Text>
          </Badge>
          <Text className="font-semibold" numberOfLines={open ? undefined : 1}>{s.title}</Text>
          <Text variant="muted" className="text-xs">{plural(s.items.length, "exercise")}</Text>
        </View>
        {onStart && s.status === "planned" && (
          <Button size="sm" onPress={onStart}>
            <Icon as={Play} className="text-primary-foreground size-4" />
            <Text>Start</Text>
          </Button>
        )}
        {collapsible && <Icon as={open ? ChevronUp : ChevronDown} className="text-muted-foreground size-5" />}
      </Pressable>
      {open && (
        <View className="border-border gap-1.5 border-t px-4 py-3">
          {s.warmup.length > 0 && <Text variant="muted" className="text-xs font-semibold uppercase">Warm-up</Text>}
          {s.warmup.map((i, n) => (
            <Line key={`w${n}`} i={i} />
          ))}
          <Text variant="muted" className="mt-1 text-xs font-semibold uppercase">Main</Text>
          {s.items.map((i, n) => (
            <Line key={`m${n}`} i={i} />
          ))}
          {notes.map((n, k) => (
            <Text key={k} variant="muted" className="mt-1 text-sm italic">{n}</Text>
          ))}
        </View>
      )}
    </Card>
  );
}
