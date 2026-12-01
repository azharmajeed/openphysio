import { getExercise } from "@openphysio/catalog";
import { useLocalSearchParams, useRouter } from "expo-router";
import { emitPainOutcome } from "../../log/painBus";
import { PainCheck } from "../../log/Pain";
import { savePain } from "../../lib/logdb";

/** Pain check as a formSheet over the session player. Same fields and outcomes as before; the player acts on the outcome. */
export default function PainSheet() {
  const { workoutId, exerciseId } = useLocalSearchParams<{ workoutId: string; exerciseId: string }>();
  const router = useRouter();
  const cur = getExercise(exerciseId);
  if (!cur) return null;
  return (
    <PainCheck
      exercise={cur}
      regression={cur.regressionId ? getExercise(cur.regressionId) : undefined}
      onSave={(v) => savePain({ workoutId, exerciseId: cur.id, ...v })}
      onSwitch={(e) => {
        emitPainOutcome({ kind: "switch", exerciseId: e.id });
        router.back();
      }}
      onStopSession={() => {
        emitPainOutcome({ kind: "stop" });
        router.back();
      }}
      onClose={() => router.back()}
    />
  );
}
