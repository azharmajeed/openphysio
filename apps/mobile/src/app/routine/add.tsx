import { getExercise } from "@openphysio/catalog";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView } from "react-native";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { appendItem, createRoutine, listRoutines, type Routine } from "../../routines/db";
import { defaultItem } from "../../routines/model";

/** "Add to routine" from an exercise page: pick a routine (or make one), then land in the builder. */
export default function AddToRoutine() {
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  const router = useRouter();
  const [list, setList] = useState<Routine[]>();
  useEffect(() => void listRoutines().then(setList), []);
  const item = defaultItem(exerciseId);
  if (!item) return null;
  const into = async (id: string) => {
    await appendItem(id, item);
    router.replace(`/routine/${id}`);
  };
  return (
    <ScrollView className="flex-1" contentContainerClassName="gap-2 px-5 pb-8 pt-5">
      <Stack.Screen options={{ title: "Add to routine" }} />
      <Text variant="title">Add {getExercise(exerciseId)?.name}</Text>
      {list?.map((r) => (
        <Pressable key={r.id} onPress={() => void into(r.id)} accessibilityRole="button" accessibilityLabel={`Add to ${r.name}`} className="min-h-12 justify-center border-t border-border py-3 active:bg-muted">
          <Text className="font-body-medium">{r.name}</Text>
          <Text variant="muted">{r.items.length} exercises{r.items.some((i) => i.exerciseId === exerciseId) ? ", already in it" : ""}</Text>
        </Pressable>
      ))}
      <Button variant="outline" onPress={() => void createRoutine("My routine").then(into)}>
        <Text>New routine with this exercise</Text>
      </Button>
    </ScrollView>
  );
}
