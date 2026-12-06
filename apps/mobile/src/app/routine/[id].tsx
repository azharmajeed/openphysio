import { Stack, useLocalSearchParams } from "expo-router";
import Builder from "../../routines/Builder";

/** Routine builder (opened from Plan > My routines). */
export default function RoutineRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      <Stack.Screen options={{ title: "Routine" }} />
      <Builder id={id} />
    </>
  );
}
