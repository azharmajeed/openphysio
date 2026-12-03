import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { Choice } from "@/components/Choice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { goals } from "../lib/goals";
import { loadProfile, saveProfile } from "../profile/db";
import { Field } from "../profile/Field";
import { GoalsSection } from "../profile/GoalsSection";
import { InjuriesSection } from "../profile/InjuriesSection";
import { MultiChoice } from "../profile/MultiChoice";
import { equipmentOptions, humanizeId, weekdayOptions } from "../profile/model";
import { flagFromText, loadHistory, markDone, saveHistory } from "./db";
import { redFlagRecordOf, type HistoryStep } from "./steps";

type Loaded = Awaited<ReturnType<typeof loadProfile>>;

const opts = (xs: readonly string[]) => xs.map((id) => ({ id, label: id }));
const EXPERIENCE = [
  { id: "new", label: "New to training" },
  { id: "some", label: "Some experience" },
  { id: "experienced", label: "Experienced" },
] as const;
const SESSION_MINUTES = [20, 30, 45, 60, 90].map((m) => ({ id: m, label: `${m} min` }));
const BREAKS = opts(["No break", "A few weeks", "Months", "A year or more"]);
const SITTING = opts(["Under 4 hours", "4 to 8 hours", "Over 8 hours"]);
const WORK = opts(["Desk", "Mixed", "On my feet", "Physical"]);
const SLEEP = opts(["Under 6 hours", "6 to 7 hours", "7 to 8 hours", "Over 8 hours"]);
const STRESS = [1, 2, 3, 4, 5].map((n) => ({ id: n, label: String(n) }));

/** Answers of one history entry kind, saved after every change. */
function useAnswers(kind: string) {
  const [a, setA] = useState<Record<string, unknown> | null>(null);
  useEffect(() => void loadHistory(kind).then(setA), [kind]);
  const set = useCallback(
    (k: string, v: unknown) =>
      setA((s) => {
        const next = { ...s, [k]: v };
        void saveHistory(kind, next);
        return next;
      }),
    [kind],
  );
  return [a, set] as const;
}

function useProfile() {
  const [p, setP] = useState<Loaded["profile"] | null>(null);
  useEffect(() => void loadProfile().then((l) => setP(l.profile)), []);
  /** Saves the change now and shows it. */
  const change = (patch: Parameters<typeof saveProfile>[0]) => {
    setP((s) => (s ? { ...s, ...patch } : s));
    void saveProfile(patch);
  };
  return [p, change] as const;
}

function Goals() {
  const [p, change] = useProfile();
  const [a, set] = useAnswers("goals");
  if (!p || !a) return null;
  const top = p.goals[0];
  const success = (a.success as Record<string, string> | undefined) ?? {};
  return (
    <View className="gap-4">
      <GoalsSection ranked={p.goals} onChange={(g) => change({ goals: g })} />
      {top && (
        <Field label={`What does success look like for ${goals.find((g) => g.id === top)?.label ?? humanizeId(top)}?`} hint="In your own words. Optional.">
          <Input value={success[top] ?? ""} onChangeText={(t) => set("success", { ...success, [top]: t })} accessibilityLabel="What success looks like" />
        </Field>
      )}
    </View>
  );
}

function Injuries({ onStop }: { onStop: (id: string) => void }) {
  const [inj, setInj] = useState<Loaded["injuries"] | null>(null);
  const [a, set] = useAnswers("injury_story");
  const reload = useCallback(() => void loadProfile().then((l) => setInj(l.injuries)), []);
  useEffect(reload, [reload]);
  if (!inj || !a) return null;
  /** A red-flag phrase in the story stops the flow before the text is saved (J1 step 8); anything else is saved as it is typed. */
  const typed = (t: string) => {
    const r = redFlagRecordOf(t);
    if (r) void flagFromText(r.id).then(() => onStop(r.id));
    else set("story", t);
  };
  return (
    <View className="gap-4">
      <Field label="Your injury story" hint="What happened, when, and what it does now. Optional.">
        <Input value={String(a.story ?? "")} onChangeText={typed} multiline accessibilityLabel="Injury story" />
      </Field>
      <InjuriesSection injuries={inj} onSaved={reload} />
    </View>
  );
}

function Training() {
  const [p, change] = useProfile();
  const [a, set] = useAnswers("training");
  if (!p || !a) return null;
  return (
    <View className="gap-4">
      <Field label="Experience">
        <Choice options={[...EXPERIENCE]} value={p.experience} onChange={(experience) => change({ experience })} label="Experience" />
      </Field>
      <Field label="What do you train now?" hint="For example gym twice a week and a run. Optional.">
        <Input value={String(a.trainsNow ?? "")} onChangeText={(t) => set("trainsNow", t)} accessibilityLabel="What you train now" />
      </Field>
      <Field label="Any recent break from training?">
        <Choice options={BREAKS} value={(a.recentBreak as string | undefined) ?? null} onChange={(v) => set("recentBreak", v)} label="Recent break" />
      </Field>
    </View>
  );
}

function Daily() {
  const [a, set] = useAnswers("daily_life");
  if (!a) return null;
  const text = (k: string) => (a[k] as string | undefined) ?? null;
  return (
    <View className="gap-4">
      <Field label="Sitting in a day">
        <Choice options={SITTING} value={text("sitting")} onChange={(v) => set("sitting", v)} label="Sitting" />
      </Field>
      <Field label="Your work">
        <Choice options={WORK} value={text("work")} onChange={(v) => set("work", v)} label="Work" />
      </Field>
      <Field label="Sleep">
        <Choice options={SLEEP} value={text("sleep")} onChange={(v) => set("sleep", v)} label="Sleep" />
      </Field>
      <Field label="Stress lately" hint="1 calm, 5 very stressed.">
        <Choice options={STRESS} value={(a.stress as number | undefined) ?? null} onChange={(v) => set("stress", v)} label="Stress" />
      </Field>
    </View>
  );
}

function TimeKit() {
  const [p, change] = useProfile();
  if (!p) return null;
  return (
    <View className="gap-4">
      <Field label="Training days" hint="None selected means any day.">
        <MultiChoice options={weekdayOptions} value={p.trainingDays} onChange={(trainingDays) => change({ trainingDays })} label="Training days" />
      </Field>
      <Field label="Session length">
        <Choice options={SESSION_MINUTES} value={p.sessionMinutes} onChange={(sessionMinutes) => change({ sessionMinutes })} label="Session length" />
      </Field>
      <Field label="Pool days">
        <MultiChoice options={weekdayOptions} value={p.poolDays} onChange={(poolDays) => change({ poolDays })} label="Pool days" />
      </Field>
      <Field label="Equipment">
        <MultiChoice options={equipmentOptions} value={p.equipment} onChange={(equipment) => change({ equipment })} label="Equipment" />
      </Field>
    </View>
  );
}

export const STEP_TITLE: Record<HistoryStep, string> = {
  goals: "Goals and success",
  injuries: "Injuries",
  training: "Training history",
  daily: "Daily life",
  timekit: "Time and kit",
};

/** One history step's questions plus Continue, which marks the step done and moves on. */
export function HistoryStepView({ step, onDone }: { step: HistoryStep; onDone: () => void }) {
  const router = useRouter();
  return (
    <View className="gap-4">
      {step === "goals" && <Goals />}
      {step === "injuries" && <Injuries onStop={(id) => router.replace(`/onboarding/stop?item=${id}`)} />}
      {step === "training" && <Training />}
      {step === "daily" && <Daily />}
      {step === "timekit" && <TimeKit />}
      <Button size="xl" onPress={() => void markDone(step).then(onDone)}>
        <Text>Continue</Text>
      </Button>
    </View>
  );
}
