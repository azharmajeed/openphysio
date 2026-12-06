import { getLibraryExercise } from "@openphysio/catalog";
import { Stack, useLocalSearchParams } from "expo-router";
import ExerciseDetail from "../../library/ExerciseDetail";

/** Exercise page: opened from the library and the session player. */
export default function ExerciseRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      <Stack.Screen options={{ title: getLibraryExercise(id)?.name ?? "Exercise" }} />
      <ExerciseDetail id={id} />
    </>
  );
}
