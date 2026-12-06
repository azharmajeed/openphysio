import { Stack, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import type { Equipment } from "@openphysio/catalog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { loadProfile } from "../../profile/db";
import { createRoutine } from "../../routines/db";
import { itemsFor } from "../../routines/model";
import { starters } from "../../routines/suggest";

/** New routine: blank, or a starting point from the suggestion records (only ones your equipment can do). */
export default function NewRoutine() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  useEffect(() => {
    loadProfile().then((p) => setEquipment((p.profile.equipment ?? []) as Equipment[]), () => {});
  }, []);
  const make = async (label: string, ids: readonly string[] = []) => router.replace(`/routine/${await createRoutine(name || label, itemsFor(ids))}`);
  return (
    <ScrollView className="flex-1" contentContainerClassName="gap-4 px-5 pb-10 pt-3" keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: "New routine" }} />
      <Input value={name} onChangeText={setName} placeholder="Routine name" accessibilityLabel="Routine name" />
      <Button onPress={() => void make("My routine")}>
        <Text>Start blank</Text>
      </Button>
      <Text variant="small" className="uppercase text-muted-foreground">Or start from</Text>
      {starters(equipment).map((s) => (
        <View key={s.id} className="gap-1 border-t border-border pt-3">
          <Text className="font-body-medium">{s.label}</Text>
          <Text variant="muted">{s.minutes} min, {s.exerciseIds.length} exercises. {s.reason}</Text>
          <Button variant="outline" size="sm" className="self-start" accessibilityLabel={`Use ${s.label}`} onPress={() => void make(s.label, s.exerciseIds)}>
            <Text>Use this</Text>
          </Button>
        </View>
      ))}
    </ScrollView>
  );
}
