import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { parseQuick } from "../lib/plan";
import { logQuick, type Planned } from "../lib/plandb";
import { STROKES, swimNotes } from "../lib/run";
import { SessionCard } from "./SessionCard";

const Choice = ({ options, value, onChange }: { options: string[]; value: string | null; onChange: (v: string) => void }) => (
  <View className="flex-row flex-wrap gap-2">
    {options.map((o) => (
      <Button key={o} size="sm" variant={value === o ? "default" : "outline"} onPress={() => onChange(o)}>
        <Text>{o}</Text>
      </Button>
    ))}
  </View>
);

const Label = ({ children }: { children: string }) => <Text className="text-sm font-medium">{children}</Text>;

/** Manual log: swims (distance, duration, stroke, notes) and the "log without GPS" fallback for runs. Planned or ad hoc. */
export function QuickLog({ planned, type = planned?.type === "swim" ? "swim" : "run", onDone }: { planned?: Planned; type?: "run" | "swim"; onDone: () => void }) {
  const target = planned?.items[0];
  const [unit, setUnit] = useState<"km" | "m">(type === "swim" || target?.unit === "meters" ? "m" : "km");
  const [minutes, setMinutes] = useState(target?.unit === "minutes" ? String(target.amount) : "");
  const [distance, setDistance] = useState("");
  const [stroke, setStroke] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [err, setErr] = useState("");

  const save = async () => {
    const v = parseQuick(minutes, distance, unit);
    if (!v) return setErr("Enter the duration in minutes (a number above 0). Distance is optional.");
    await logQuick(type, planned, { ...v, notes: type === "swim" ? (swimNotes(stroke, notes) ?? "") : notes });
    onDone();
  };

  return (
    <ScrollView className="bg-background" contentContainerClassName="gap-3 p-4">
      {planned && <SessionCard s={planned} />}
      <Text className="text-lg font-semibold">{type === "swim" ? "Log a swim" : "Log it"}</Text>
      <Label>Duration (min)</Label>
      <Input value={minutes} onChangeText={setMinutes} keyboardType="decimal-pad" />
      <Label>Distance</Label>
      <View className="flex-row items-center gap-2">
        <Input value={distance} onChangeText={setDistance} keyboardType="decimal-pad" className="flex-1" />
        <Choice options={["km", "m"]} value={unit} onChange={(u) => setUnit(u as "km" | "m")} />
      </View>
      {type === "swim" && (
        <>
          <Label>Stroke (optional)</Label>
          <Choice options={[...STROKES]} value={stroke} onChange={(s) => setStroke(s === stroke ? null : s)} />
        </>
      )}
      <Label>Notes (optional)</Label>
      <Input value={notes} onChangeText={setNotes} />
      {err !== "" && <Text className="text-stop">{err}</Text>}
      <Button onPress={() => void save()}>
        <Text>{planned ? "Save and complete" : "Save"}</Text>
      </Button>
    </ScrollView>
  );
}
