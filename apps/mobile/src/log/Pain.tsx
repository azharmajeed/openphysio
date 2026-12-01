import type { Exercise } from "@openphysio/catalog";
import { BODY_AREAS, PAIN_KINDS, painAdvice, type BodyArea, type PainAdvice, type PainKind } from "@openphysio/core";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Choice } from "@/components/Choice";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { painModel } from "../lib/adaptrecords";

export const ADVICE: Record<PainAdvice, string> = {
  continue: "Mild ache. You can continue; stop if it gets worse.",
  easier_variant: "Pain is high or worsening. Switch to an easier variant, or stop this exercise.",
  stop_see_physio: "Stop this session now and see a physio before training again.",
};

/** Score + kind + area -> painAdvice -> saved entry and next step. Shown in the pain sheet. */
export function PainCheck(p: {
  exercise: Exercise;
  regression?: Exercise;
  onSave: (v: { bodyArea: BodyArea; score: number; kind: PainKind }) => Promise<unknown>;
  onSwitch: (e: Exercise) => void;
  onStopSession: () => void;
  onClose: () => void;
}) {
  const [score, setScore] = useState(3);
  const [kind, setKind] = useState<PainKind>("ache");
  const [area, setArea] = useState<BodyArea>(p.exercise.loads[0] ?? BODY_AREAS[0]);
  const [advice, setAdvice] = useState<PainAdvice | null>(null);

  const save = async () => {
    await p.onSave({ bodyArea: area, score, kind });
    setAdvice(painAdvice({ score, kind }, painModel));
  };

  return (
    <ScrollView className="bg-background flex-1" contentContainerClassName="gap-4 p-5 pb-8">
      <Text variant="title">Pain check: {p.exercise.name}</Text>
      {advice ? (
        <>
          <Text variant="body-large" className={advice === "stop_see_physio" ? "text-stop" : advice === "easier_variant" ? "text-watch" : ""}>
            {ADVICE[advice]}
          </Text>
          {advice === "easier_variant" && p.regression && (
            <Button size="xl" onPress={() => p.onSwitch(p.regression!)}>
              <Text>Switch to {p.regression.name}</Text>
            </Button>
          )}
          {advice === "stop_see_physio" && (
            <Button size="xl" variant="destructive" onPress={p.onStopSession}>
              <Text>End session</Text>
            </Button>
          )}
          <Button size="xl" variant="quiet" onPress={p.onClose}>
            <Text>Close</Text>
          </Button>
        </>
      ) : (
        <>
          <View className="gap-2">
            <Text variant="small">Score (0-10)</Text>
            <Choice label="Score" options={Array.from({ length: 11 }, (_, i) => ({ id: i, label: String(i) }))} value={score} onChange={setScore} />
          </View>
          <View className="gap-2">
            <Text variant="small">Kind</Text>
            <Choice label="Kind" options={PAIN_KINDS.map((k) => ({ id: k, label: k.replace("_", " ") }))} value={kind} onChange={setKind} />
          </View>
          <View className="gap-2">
            <Text variant="small">Area</Text>
            <Choice label="Area" options={BODY_AREAS.map((a) => ({ id: a, label: a.replace("_", " ") }))} value={area} onChange={setArea} />
          </View>
          <Button size="xl" onPress={() => void save()}>
            <Text>Save pain entry</Text>
          </Button>
          <Button size="xl" variant="quiet" onPress={p.onClose}>
            <Text>Cancel</Text>
          </Button>
        </>
      )}
    </ScrollView>
  );
}
