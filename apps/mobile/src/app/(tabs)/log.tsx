import { getExercise } from "@openphysio/catalog";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Choice } from "@/components/Choice";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { LOGGABLE_TYPES, fmtSet, type LoggableType } from "../../lib/log";
import { plural } from "../../lib/plan";
import { fmtDistance, fmtPace } from "../../lib/run";
import { activeWorkout, history, startWorkout } from "../../lib/logdb";
import { Session } from "../../log/Session";
import { activeRun } from "../../run/rundb";

export default function Log() {
  const [active, setActive] = useState<Awaited<ReturnType<typeof activeWorkout>>>();
  const [past, setPast] = useState<Awaited<ReturnType<typeof history>>>([]);
  const [type, setType] = useState<LoggableType>(LOGGABLE_TYPES[0]);
  const [loaded, setLoaded] = useState(false);
  const [runOn, setRunOn] = useState(false);
  const router = useRouter();

  const load = useCallback(async () => {
    setActive(await activeWorkout());
    setPast(await history());
    setRunOn(!!(await activeRun()));
    setLoaded(true);
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!loaded) return null;
  if (active) return <Session key={active.id} workout={active} onDone={load} />;

  return (
    <ScrollView className="bg-background" contentContainerClassName="gap-3 px-5 pb-8 pt-4">
      <Text variant="title">Start a session</Text>
      <Choice options={LOGGABLE_TYPES.map((t) => ({ id: t, label: t }))} value={type} onChange={setType} label="Session type" />
      <Button size="xl" onPress={() => void startWorkout(type).then(load)}>
        <Text>Start {type} session</Text>
      </Button>

      <Text variant="title" className="mt-5">Run or swim</Text>
      <View className="flex-row gap-2">
        <Button variant="quiet" size="lg" className="flex-1" onPress={() => router.push("/run")}>
          <Text>{runOn ? "Resume run" : "Start GPS run"}</Text>
        </Button>
        <Button variant="quiet" size="lg" className="flex-1" onPress={() => router.push("/swim")}>
          <Text>Log a swim</Text>
        </Button>
      </View>

      <Text variant="title" className="mt-5">History</Text>
      {past.length === 0 && <Text variant="muted">No sessions logged yet.</Text>}
      <View>
        {past.map((w) => (
          <Pressable
            key={w.id}
            disabled={!(w.type === "swim" || (w.type === "run" && w.source === "gps"))}
            onPress={() => router.push(`/run/${w.id}`)}
            className="gap-0.5 border-t border-border py-3"
          >
            <Text className="font-body-medium">
              {new Date(w.startedAt).toLocaleString()} · {w.type} · {Math.round((w.durationS ?? 0) / 60)} min{w.distanceM ? ` · ${fmtDistance(w.type, w.distanceM)}` : ""}
              {w.type === "run" && w.distanceM && w.durationS ? ` · ${fmtPace((w.durationS / w.distanceM) * 1000)} /km` : ""}
              {w.sets.length ? ` · ${plural(w.sets.length, "set")}` : ""}
            </Text>
            {w.notes ? <Text variant="muted">{w.notes}</Text> : null}
            {w.sets.map((s) => {
              const e = getExercise(s.exerciseId);
              return <Text key={s.id} variant="muted">{e ? `${e.name}: ${fmtSet(e, s)}` : s.exerciseId}</Text>;
            })}
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}
