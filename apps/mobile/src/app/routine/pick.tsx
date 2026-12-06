import { Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import LibraryScreen from "../../library/LibraryScreen";
import { appendItem } from "../../routines/db";
import { defaultItem } from "../../routines/model";

/** The library in picking mode: tapping an exercise adds it to the routine; Back returns to the builder. */
export default function PickRoute() {
  const { routineId } = useLocalSearchParams<{ routineId: string }>();
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const pick = (exerciseId: string) => {
    const item = defaultItem(exerciseId);
    if (!item || picked.has(exerciseId)) return;
    setPicked(new Set([...picked, exerciseId]));
    void appendItem(routineId, item);
  };
  return (
    <>
      <Stack.Screen options={{ title: "Add exercises" }} />
      <LibraryScreen onPick={pick} picked={picked} />
    </>
  );
}
