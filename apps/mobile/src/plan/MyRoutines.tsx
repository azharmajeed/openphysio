import { useFocusEffect, useRouter } from "expo-router";
import { Plus } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { plural } from "../lib/plan";
import { listRoutines, type Routine } from "../routines/db";

/** Plan > My routines: the routines you built; tap one to edit or start it. */
export function MyRoutines() {
  const router = useRouter();
  const [list, setList] = useState<Routine[]>([]);
  useFocusEffect(useCallback(() => void listRoutines().then(setList), []));
  return (
    <View className="gap-2">
      <Text className="font-semibold">My routines</Text>
      {list.length === 0 && <Text variant="muted">Build your own from the exercise library.</Text>}
      {list.map((r) => (
        <Card key={r.id} className="gap-0 py-0">
          <Pressable onPress={() => router.push(`/routine/${r.id}`)} accessibilityRole="button" accessibilityLabel={`Routine ${r.name}`} className="px-4 py-3">
            <Text className="font-semibold">{r.name}</Text>
            <Text variant="muted" className="text-xs">{plural(r.items.length, "exercise")}</Text>
          </Pressable>
        </Card>
      ))}
      <Button variant="outline" size="sm" className="self-start" onPress={() => router.push("/routine/new")}>
        <Icon as={Plus} className="size-4" />
        <Text>New routine</Text>
      </Button>
    </View>
  );
}
