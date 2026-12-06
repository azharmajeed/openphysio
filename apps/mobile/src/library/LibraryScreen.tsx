import { useEffect, useMemo, useState } from "react";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import { BodyMap, type Injured } from "@/components/BodyMap";
import { Choice } from "@/components/Choice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { loadProfile, type Injury } from "../profile/db";
import { humanizeId } from "../profile/model";
import { ExerciseRow } from "./ExerciseRow";
import { MuscleSheet } from "./MuscleSheet";
import { cautionAreas, equipmentList, exercisesFor, goalList, hasFilter, muscleList, NO_FILTERS, search, type Filters } from "./model";

const ANY = "any";

/** Learn > Exercises (and, with onPick, the routine builder's picker): body map and muscle list, tap a muscle for its sheet; search and filters (equipment, goal). All from bundled data, so it works offline. */
export default function LibraryScreen({ onPick, picked }: { onPick?: (exerciseId: string) => void; picked?: ReadonlySet<string> } = {}) {
  const router = useRouter();
  const [view, setView] = useState<"front" | "back">("front");
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [muscle, setMuscle] = useState<string>();
  const [injuries, setInjuries] = useState<Injury[]>([]);

  useEffect(() => {
    loadProfile().then((p) => setInjuries(p.injuries), () => {});
  }, []);
  const active = injuries.filter((i) => i.status !== "resolved");
  const rings: Injured[] = active.map((i) => ({ area: i.bodyArea, side: i.side }));

  const results = useMemo(() => search(filters), [filters]);
  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }));
  const searching = filters.query.trim().length > 0;

  return (
    <ScrollView className="flex-1" contentContainerClassName="gap-3 px-5 pb-8 pt-3" keyboardShouldPersistTaps="handled">
      <Input value={filters.query} onChangeText={(query) => set({ query })} placeholder="Search exercises" accessibilityLabel="Search exercises" returnKeyType="search" autoCorrect={false} />
      <Text variant="small" className="text-muted-foreground">Equipment</Text>
      <Choice
        label="Equipment"
        value={filters.equipment ?? ANY}
        options={[{ id: ANY, label: "Any" }, ...equipmentList.map((id) => ({ id, label: humanizeId(id) }))]}
        onChange={(id) => set({ equipment: id === ANY ? null : (id as Filters["equipment"]) })}
      />
      <Text variant="small" className="text-muted-foreground">Goal</Text>
      <Choice label="Goal" value={filters.goal ?? ANY} options={[{ id: ANY, label: "Any" }, ...goalList]} onChange={(id) => set({ goal: id === ANY ? null : id })} />
      {hasFilter(filters) && (
        <Button variant="ghost" className="self-start" onPress={() => set({ equipment: null, goal: null })}>
          <Text>Clear filters</Text>
        </Button>
      )}

      {searching ? (
        <View>
          <Text variant="muted" className="mb-1">
            {results.length} {results.length === 1 ? "exercise" : "exercises"}
          </Text>
          {results.map((e) => (
            <ExerciseRow key={e.id} exercise={e} caution={cautionAreas(e, active)} added={picked?.has(e.id)} onPress={() => (onPick ? onPick(e.id) : router.push({ pathname: "/exercise/[id]", params: { id: e.id } }))} />
          ))}
          {results.length === 0 && <Text variant="muted">Nothing matches. Try another name or clear the filters.</Text>}
        </View>
      ) : (
        <>
          <Choice
            label="Body view"
            value={view}
            options={[
              { id: "front", label: "Front" },
              { id: "back", label: "Back" },
            ]}
            onChange={setView}
          />
          <View className="items-center">
            <BodyMap view={view} primary={muscle ? [muscle] : []} injured={rings} onPress={setMuscle} height={300} />
          </View>
          <View>
            {muscleList.map((m) => {
              const n = exercisesFor(m.id, filters).length;
              return (
                <Pressable
                  key={m.id}
                  onPress={() => setMuscle(m.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${m.name}, ${n} exercises`}
                  className="min-h-12 flex-row items-center justify-between border-t border-border py-3 active:bg-muted">
                  <Text className="font-body-medium">{m.name}</Text>
                  <Text variant="muted">{n}</Text>
                </Pressable>
              );
            })}
          </View>
        </>
      )}
      <MuscleSheet muscleId={muscle} filters={filters} injuries={active} onClose={() => setMuscle(undefined)} onPick={onPick} picked={picked} />
    </ScrollView>
  );
}
