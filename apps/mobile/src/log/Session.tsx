import { getExercise, type Exercise } from "@openphysio/catalog";
import type { PlanItem } from "@openphysio/core";
import { useNavigation, useRouter } from "expo-router";
import { Mic, Minus, Plus, X } from "lucide-react-native";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Choice } from "@/components/Choice";
import { formatRest } from "@/components/dose";
import { DosePill } from "@/components/DosePill";
import { IconButton } from "@/components/IconButton";
import { MediaFrame } from "@/components/MediaFrame";
import { TapeMark } from "@/components/TapeMark";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { db } from "../db";
import { checkInDates } from "../lib/adaptdb";
import { draftFor, fmtSet, restFor, RPE_OPTIONS, STEPS, type LoggableType, type SetDraft } from "../lib/log";
import { addSet, discardWorkout, finishWorkout, loadContext, undoSet, workoutSets } from "../lib/logdb";
import { targetDraft, ymd } from "../lib/plan";
import { getPlanned } from "../lib/plandb";
import { loadPlay } from "../play/playdb";
import { onPainOutcome, type PainOutcome } from "./painBus";
import { Picker, type PickerCtx } from "./Picker";
import { RestTimer } from "./Rest";
import { Summary } from "./Summary";
import { useVoice } from "./useVoice";
import { sessionPoints } from "./whyHow";
import { WhyHowSheet } from "./WhyHowSheet";

type W = { id: string; type: string; startedAt: number; plannedSessionId?: string | null };
type Step = { item: PlanItem; warmup: boolean };
type SetRow = Awaited<ReturnType<typeof workoutSets>>[number];

function Stepper(p: { label: string; value: number; step: number; unit: string; big?: boolean; onChange: (v: number) => void }) {
  const set = (v: number) => p.onChange(Math.max(0, Math.round(v * 100) / 100));
  const size = p.big ? "size-14 rounded-2xl" : "size-11 rounded-xl";
  return (
    <View className="flex-row items-center justify-between">
      <IconButton variant="quiet" icon={Minus} label={`Less ${p.label}`} className={size} onPress={() => set(p.value - p.step)} />
      <View className="items-center">
        <Text variant={p.big ? "counter" : "title"}>{p.value}</Text>
        <Text variant="muted">{p.unit}</Text>
      </View>
      <IconButton variant="quiet" icon={Plus} label={`More ${p.label}`} className={size} onPress={() => set(p.value + p.step)} />
    </View>
  );
}

/** One exercise per screen: media, name, target, one cue, set logging (tap or voice), then Next. Pain opens as a sheet. */
export function Session({ workout, onDone }: { workout: W; onDone: () => void }) {
  // Hide the screen header while a session is open and give it back on exit (a <Stack.Screen> option stayed hidden after the session ended).
  const nav = useNavigation();
  useLayoutEffect(() => {
    nav.setOptions({ headerShown: false });
    return () => nav.setOptions({ headerShown: true });
  }, [nav]);
  const type = workout.type as LoggableType;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [ctx, setCtx] = useState<PickerCtx>({ equipment: [], injuries: [] });
  const [sets, setSets] = useState<SetRow[]>([]);
  const [extra, setExtra] = useState<string[]>([]); // exercises added but not yet logged
  const [curId, setCurId] = useState<string | null>(null);
  const [draft, setDraft] = useState<SetDraft | null>(null);
  const [restEnds, setRestEnds] = useState<number | null>(null);
  const [picking, setPicking] = useState(false);
  const [why, setWhy] = useState(false);
  const [summary, setSummary] = useState<{ sets: number; points: number | null; painStop: boolean } | null>(null);
  const voice = useVoice();
  // Planned session: warm-up first, then the exercises (first item wins when an exercise repeats).
  const [steps, setSteps] = useState<Step[]>([]);
  const positioned = useRef(false);

  const [setsLoaded, setSetsLoaded] = useState(false);
  const reload = useCallback(() => workoutSets(workout.id).then((r) => { setSets(r); setSetsLoaded(true); }), [workout.id]);
  useEffect(() => {
    void reload();
    void loadContext().then(setCtx);
  }, [reload]);

  useEffect(() => {
    if (!workout.plannedSessionId) return;
    void getPlanned(workout.plannedSessionId).then((p) => {
      if (!p) return;
      const all = [...p.warmup.map((item) => ({ item, warmup: true })), ...p.items.map((item) => ({ item, warmup: false }))];
      setSteps(all.filter((x, i) => all.findIndex((y) => y.item.exerciseId === x.item.exerciseId) === i));
    });
  }, [workout.plannedSessionId]);

  const stepOf = (id: string) => steps.find((x) => x.item.exerciseId === id);
  const order = [...new Set([...steps.map((x) => x.item.exerciseId), ...sets.map((s) => s.exerciseId), ...extra])];
  const cur = curId ? getExercise(curId) : undefined;
  const curSets = sets.filter((s) => s.exerciseId === curId);
  const lastOf = (id: string) => sets.filter((s) => s.exerciseId === id).at(-1);

  const select = (e: Exercise) => {
    setCurId(e.id);
    setDraft(targetDraft(e, stepOf(e.id)?.item, lastOf(e.id)));
    setExtra((x) => (x.includes(e.id) ? x : [...x, e.id]));
    setPicking(false);
    setRestEnds(null);
    voice.clear();
  };

  const log = async (d: SetDraft) => {
    if (!cur) return;
    await addSet(workout.id, cur, d, curSets.length);
    await reload();
    setRestEnds(Date.now() + (stepOf(cur.id)?.item.restSec || restFor(cur)) * 1000);
    voice.clear();
  };

  const confirmVoice = () => {
    const v = voice.parsed;
    const last = curId ? lastOf(curId) : undefined;
    if (!v || !cur) return;
    if (v.same && last) return void log(draftFor(cur, last));
    const next = { ...(draft ?? draftFor(cur)), ...(v.reps !== undefined && { reps: v.reps }), ...(v.loadKg !== undefined && { loadKg: v.loadKg }), ...(v.rpe !== undefined && { rpe: v.rpe }) };
    setDraft(next);
    void log(next);
  };

  // Start on the first step with sets left, once the plan and logged sets are loaded.
  useEffect(() => {
    if (positioned.current || !steps.length || !setsLoaded) return;
    positioned.current = true;
    const left = steps.find((x) => sets.filter((s) => s.exerciseId === x.item.exerciseId).length < x.item.sets) ?? steps.at(-1)!;
    const e = getExercise(left.item.exerciseId);
    if (e) select(e);
  });

  const finish = async (painStop = false) => {
    await finishWorkout(workout.id, workout.startedAt);
    const today = ymd(new Date());
    const [rows, play] = await Promise.all([workoutSets(workout.id), loadPlay(db, today, checkInDates()).catch(() => null)]);
    setSummary({ sets: rows.length, points: play ? sessionPoints(play.ledgerToday, workout, today) : null, painStop });
  };

  // The pain sheet is its own route; it reports what the user chose (easier variant, end session) here.
  const outcome = useRef<(o: PainOutcome) => void>(() => {});
  outcome.current = (o) => {
    if (o.kind === "stop") return void finish(true);
    const e = getExercise(o.exerciseId);
    if (e) select(e);
  };
  useEffect(() => onPainOutcome((o) => outcome.current(o)), []);

  const leave = () =>
    Alert.alert("Leave session?", "Finish keeps your logged sets. Discard removes them from history.", [
      { text: "Keep logging" },
      { text: "Finish session", onPress: () => void finish() },
      { text: "Discard", style: "destructive", onPress: () => void discardWorkout(workout.id).then(onDone) },
    ]);

  const idx = curId ? order.indexOf(curId) : -1;
  const go = (to: number) => {
    const e = getExercise(order[to] ?? "");
    if (e) select(e);
  };
  const item = curId ? stepOf(curId)?.item : undefined;
  const last = idx >= 0 && idx === order.length - 1;
  const nextName = !last && idx >= 0 ? (getExercise(order[idx + 1]!)?.name ?? "") : "";

  if (summary) return <Summary {...summary} onDone={onDone} />;
  if (picking) return <Picker type={type} ctx={ctx} onPick={select} onClose={() => setPicking(false)} />;

  return (
    <View className="bg-background flex-1" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center gap-3 px-3 pt-2">
        <IconButton icon={X} label="Leave session" onPress={leave} />
        <View className="flex-1 flex-row gap-1">
          {order.map((id, i) => (
            <View key={id} className="flex-1">
              {i === idx ? <TapeMark className="h-1" /> : <View className={cn("h-1 rounded-full", i < idx ? "bg-foreground" : "bg-border")} />}
            </View>
          ))}
        </View>
        {idx >= 0 && (
          <Text variant="caption" className="text-muted-foreground">
            {idx + 1} of {order.length}
          </Text>
        )}
      </View>

      {cur && draft ? (
        <>
          <ScrollView contentContainerClassName="gap-4 p-4">
            <MediaFrame exerciseId={cur.id} />
            <View className="flex-row items-end justify-between gap-3">
              <View className="flex-1 gap-1">
                {stepOf(cur.id)?.warmup && (
                  <Text variant="caption" className="text-muted-foreground">
                    Warm-up
                  </Text>
                )}
                <Text variant="screen-title">{cur.name}</Text>
                {cur.cues[0] ? <Text variant="body-large">{cur.cues[0]}</Text> : null}
              </View>
              <Pressable onPress={() => setWhy(true)} accessibilityRole="button" className="min-h-11 justify-center">
                <Text variant="caption" className="underline">
                  Why and how
                </Text>
              </Pressable>
            </View>
            {item && (
              <View className="flex-row items-center gap-3">
                <DosePill sets={item.sets} amount={item.amount} unit={item.unit} />
                <Text variant="muted">{formatRest(item.restSec)}</Text>
              </View>
            )}
            {item?.notes ? <Text variant="muted">{item.notes}</Text> : null}

            {restEnds ? (
              <RestTimer endsAt={restEnds} onChange={setRestEnds} />
            ) : (
              <View className="bg-card border-border gap-4 rounded-2xl border p-4">
                <Text variant="caption" className="text-muted-foreground">
                  {item ? `Set ${curSets.length + 1} of ${item.sets}` : `Set ${curSets.length + 1}`}
                </Text>
                {cur.unit === "reps" ? (
                  <Stepper big label="reps" unit="reps" value={draft.reps} step={STEPS.reps} onChange={(reps) => setDraft({ ...draft, reps })} />
                ) : (
                  <Stepper big label="time" unit="seconds" value={draft.durationS} step={STEPS.durationS} onChange={(durationS) => setDraft({ ...draft, durationS })} />
                )}
                <Stepper label="load" unit="kg" value={draft.loadKg} step={STEPS.loadKg} onChange={(loadKg) => setDraft({ ...draft, loadKg })} />
                <View className="gap-2">
                  <Text variant="small">Effort (RPE)</Text>
                  <Choice label="RPE" options={RPE_OPTIONS.map((n) => ({ id: n, label: String(n) }))} value={draft.rpe} onChange={(rpe) => setDraft({ ...draft, rpe: draft.rpe === rpe ? null : rpe })} />
                </View>
                <View className="flex-row items-center gap-3">
                  <Pressable
                    disabled={!voice.available}
                    onPressIn={() => void voice.start()}
                    onPressOut={voice.stop}
                    accessibilityRole="button"
                    accessibilityLabel={!voice.available ? "Voice unavailable" : voice.listening ? "Listening" : "Hold to talk"}
                    className={cn("size-14 items-center justify-center rounded-full", voice.listening ? "bg-primary" : "bg-muted", !voice.available && "opacity-40")}>
                    <Icon as={Mic} className={cn("size-6", voice.listening && "text-primary-foreground")} />
                  </Pressable>
                  <Button className="flex-1" size="xl" onPress={() => void log(draft)}>
                    <Text>Log set</Text>
                  </Button>
                </View>
                <Text variant="caption" className="text-muted-foreground text-center">
                  {!voice.available ? "Voice unavailable" : voice.listening ? "Listening..." : "Hold the mic to talk"}
                </Text>
                {voice.heard !== "" && <Text variant="body">Heard: {voice.heard}</Text>}
                {voice.parsed && (
                  <Button size="xl" variant="quiet" onPress={confirmVoice}>
                    <Text>
                      {voice.parsed.same
                        ? "Confirm: same again"
                        : `Confirm: ${fmtSet(cur, { reps: voice.parsed.reps ?? draft.reps, loadKg: voice.parsed.loadKg ?? draft.loadKg, durationS: draft.durationS, rpe: voice.parsed.rpe ?? draft.rpe })}`}
                    </Text>
                  </Button>
                )}
                {curSets.length > 0 && (
                  <View className="flex-row gap-3">
                    <Button className="flex-1" variant="quiet" onPress={() => void log(draftFor(cur, lastOf(cur.id)))}>
                      <Text>Repeat last set</Text>
                    </Button>
                    <Button className="flex-1" variant="quiet" onPress={() => void undoSet(lastOf(cur.id)!.id).then(reload)}>
                      <Text>Undo last set</Text>
                    </Button>
                  </View>
                )}
              </View>
            )}

            {curSets.length > 0 && (
              <View className="gap-1">
                {curSets.map((s, i) => (
                  <Text key={s.id} variant="body">
                    Set {i + 1}: {fmtSet(cur, s)}
                    {s.footContacts ? ` (${s.footContacts} contacts)` : ""}
                  </Text>
                ))}
              </View>
            )}

            <View className="flex-row gap-3">
              <Button className="flex-1" variant="outline" onPress={() => router.push({ pathname: "/session/pain", params: { workoutId: workout.id, exerciseId: cur.id } })}>
                <Text className="text-stop">Pain</Text>
              </Button>
              <Button className="flex-1" variant="outline" onPress={() => setPicking(true)}>
                <Text>Add exercise</Text>
              </Button>
            </View>
          </ScrollView>
          <WhyHowSheet exerciseId={cur.id} name={cur.name} open={why} onClose={() => setWhy(false)} />
        </>
      ) : (
        <View className="flex-1 justify-center gap-4 p-5">
          <Text variant="title">Pick your first exercise</Text>
          <Button size="xl" onPress={() => setPicking(true)}>
            <Text>Add exercise</Text>
          </Button>
          <Button size="xl" variant="quiet" onPress={leave}>
            <Text>Leave session</Text>
          </Button>
        </View>
      )}

      {cur && (
        <View className="border-border flex-row items-center gap-3 border-t px-4 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
          <Button variant="quiet" size="xl" disabled={idx <= 0} onPress={() => go(idx - 1)}>
            <Text>Back</Text>
          </Button>
          <Button className="flex-1" size="xl" variant={last ? "primary" : "quiet"} onPress={() => (last ? void finish() : go(idx + 1))}>
            <Text numberOfLines={1}>{last ? "Finish session" : `Next: ${nextName}`}</Text>
          </Button>
        </View>
      )}
    </View>
  );
}
