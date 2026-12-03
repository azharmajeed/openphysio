import { ArrowDown, ArrowUp, X } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { goals } from "../lib/goals";
import { humanizeId, move } from "./model";

/** One goal: what it needs and how progress is measured, from its knowledge record. */
function GoalInfo({ id }: { id: string }) {
  const g = goals.find((x) => x.id === id);
  if (!g) return <Text variant="muted">{humanizeId(id)}</Text>;
  const measures = g.progressMeasures.map((m) => humanizeId(m.kind === "test" ? m.testId : m.metric)).join(", ");
  return (
    <>
      <Text variant="muted">{g.description}</Text>
      <Text variant="caption" className="text-muted-foreground">{`Needs: ${[...new Set(g.needs.map((n) => humanizeId(n.quality)))].join(", ")}. Progress shown by: ${measures}.`}</Text>
    </>
  );
}

/** A goal that can be added: one line, with its needs and progress measures a tap away (keeps the list short). */
function AddRow({ id, label, onAdd }: { id: string; label: string; onAdd: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Card className="gap-1 px-4 py-2">
      <View className="flex-row items-center gap-2">
        <Text className="flex-1 font-body-bold">{label}</Text>
        <Button size="sm" variant="quiet" accessibilityLabel={`What ${label} needs`} onPress={() => setOpen(!open)}>
          <Text>{open ? "Hide" : "Needs"}</Text>
        </Button>
        <Button size="sm" accessibilityLabel={`Add ${label}`} onPress={onAdd}>
          <Text>Add</Text>
        </Button>
      </View>
      {open && <GoalInfo id={id} />}
    </Card>
  );
}

/** Ranked goals: the first is the most important. Up and down buttons re-rank (drag is not needed for nine goals). */
export function GoalsSection({ ranked, onChange }: { ranked: string[]; onChange: (g: string[]) => void }) {
  const [adding, setAdding] = useState(false);
  const rest = goals.filter((g) => !ranked.includes(g.id));
  return (
    <View className="gap-2">
      <Text variant="title">Goals</Text>
      <Text variant="muted">The plan spends most of its time on the top ones.</Text>
      {ranked.map((id, i) => {
        const label = goals.find((g) => g.id === id)?.label ?? humanizeId(id);
        return (
        <Card key={id} className="gap-2 px-4 py-3">
          <View className="flex-row items-center gap-2">
            <Text className="w-6 font-display-bold">{i + 1}</Text>
            <Text className="flex-1 font-body-bold">{label}</Text>
            <Button size="icon" variant="quiet" disabled={i === 0} accessibilityLabel={`Move ${label} up`} onPress={() => onChange(move(ranked, i, -1))}>
              <Icon as={ArrowUp} className="text-foreground" />
            </Button>
            <Button size="icon" variant="quiet" disabled={i === ranked.length - 1} accessibilityLabel={`Move ${label} down`} onPress={() => onChange(move(ranked, i, 1))}>
              <Icon as={ArrowDown} className="text-foreground" />
            </Button>
            <Button size="icon" variant="quiet" accessibilityLabel={`Remove ${label}`} onPress={() => onChange(ranked.filter((g) => g !== id))}>
              <Icon as={X} className="text-foreground" />
            </Button>
          </View>
        </Card>
        );
      })}
      {!ranked.length && <Text variant="muted">No goals yet. Add one.</Text>}
      <Button variant="quiet" size="lg" onPress={() => setAdding(!adding)}>
        <Text>{adding ? "Close" : "Add a goal"}</Text>
      </Button>
      {adding && rest.map((g) => <AddRow key={g.id} id={g.id} label={g.label} onAdd={() => { setAdding(false); onChange([...ranked, g.id]); }} />)}
    </View>
  );
}
