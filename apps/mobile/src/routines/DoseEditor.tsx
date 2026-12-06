import { Minus, Plus } from "lucide-react-native";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { DosePill } from "@/components/DosePill";
import { IconButton } from "@/components/IconButton";
import { InfoSheet } from "@/components/InfoSheet";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import type { RoutineItem } from "./model";

const AMOUNT_STEP = { reps: 1, seconds: 5, minutes: 1, meters: 10 } as const;
const AMOUNT_LABEL = { reps: "Reps", seconds: "Seconds", minutes: "Minutes", meters: "Metres" } as const;

function Stepper({ label, value, step, min, onChange }: { label: string; value: number; step: number; min: number; onChange: (v: number) => void }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text>{label}</Text>
      <View className="flex-row items-center gap-3">
        <IconButton variant="quiet" icon={Minus} label={`Less ${label.toLowerCase()}`} onPress={() => onChange(Math.max(min, value - step))} />
        <Text variant="title" className="min-w-12 text-center">{value}</Text>
        <IconButton variant="quiet" icon={Plus} label={`More ${label.toLowerCase()}`} onPress={() => onChange(value + step)} />
      </View>
    </View>
  );
}

/** Edit a row's dose: sets, reps or time, rest. The pill on top shows the result. */
export function DoseEditor({ item, name, onClose, onSave }: { item?: RoutineItem; name?: string; onClose: () => void; onSave: (i: RoutineItem) => void }) {
  const [d, setD] = useState(item);
  useEffect(() => setD(item), [item]);
  return (
    <InfoSheet open={!!item} onClose={onClose} title={name ?? "Dose"}>
      {d && (
        <>
          <View className="items-start">
            <DosePill sets={d.sets} amount={d.amount} unit={d.unit} />
          </View>
          <Stepper label="Sets" value={d.sets} step={1} min={1} onChange={(sets) => setD({ ...d, sets })} />
          <Stepper label={AMOUNT_LABEL[d.unit]} value={d.amount} step={AMOUNT_STEP[d.unit]} min={1} onChange={(amount) => setD({ ...d, amount })} />
          <Stepper label="Rest (s)" value={d.restSec} step={15} min={0} onChange={(restSec) => setD({ ...d, restSec })} />
          <Button onPress={() => onSave(d)}>
            <Text>Save dose</Text>
          </Button>
        </>
      )}
    </InfoSheet>
  );
}
