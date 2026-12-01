import type { Exercise, SessionType } from "@openphysio/catalog";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Choice } from "@/components/Choice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { pickerExercises, pickerSessionTypes, PRESETS, type LoggableType } from "../lib/log";

export type PickerCtx = {
  equipment: Parameters<typeof pickerExercises>[1]["equipment"];
  injuries: Parameters<typeof pickerExercises>[2];
};

/** Injury-filtered catalogue picker with search and session-type chips. */
export function Picker(p: { type: LoggableType; ctx: PickerCtx; onPick: (e: Exercise) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [st, setSt] = useState<SessionType | null>(PRESETS[p.type].sessionTypes?.[0] ?? null);
  const list = pickerExercises(p.type, p.ctx, p.ctx.injuries, { query, sessionType: st });
  return (
    <View className="bg-background flex-1 gap-3 p-4">
      <Input value={query} onChangeText={setQuery} placeholder="Search exercises" />
      <ScrollView className="max-h-32 grow-0">
        <Choice
          label="Session type"
          options={[{ id: "", label: "All" }, ...pickerSessionTypes.map((t) => ({ id: t as string, label: t.replace("_", " ") }))]}
          value={st ?? ""}
          onChange={(v) => setSt((v || null) as SessionType | null)}
        />
      </ScrollView>
      <ScrollView>
        {list.map((e) => (
          <Pressable key={e.id} onPress={() => p.onPick(e)} className="border-border border-b py-3.5 active:bg-muted">
            <Text variant="body-large">{e.name}</Text>
          </Pressable>
        ))}
        {list.length === 0 && <Text variant="muted">Nothing matches (injuries and equipment are applied).</Text>}
      </ScrollView>
      <Button variant="quiet" size="xl" onPress={p.onClose}>
        <Text>Back</Text>
      </Button>
    </View>
  );
}
