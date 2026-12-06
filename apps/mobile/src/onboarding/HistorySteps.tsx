import { useRouter } from "expo-router";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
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

const DEBOUNCE_MS = 400;

/** Shared by one step's fields: text commits (red-flag check first) and pending saves, both run before Continue moves on. */
type Flow = { commits: Set<() => Promise<boolean>>; flushers: Set<() => Promise<void>>; stop: (id: string) => void };
const FlowCtx = createContext<Flow | null>(null);
const useFlow = () => useContext(FlowCtx)!;

/** Answers of one history entry kind: shown at once, written in one debounced statement (and flushed on Continue or leaving). */
function useAnswers(kind: string) {
  const flow = useFlow();
  const [a, setA] = useState<Record<string, unknown> | null>(null);
  const latest = useRef<Record<string, unknown> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dirty = useRef(false);
  useEffect(() => void loadHistory(kind).then((l) => { latest.current = l; setA(l); }), [kind]);
  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (dirty.current && latest.current) {
      dirty.current = false;
      await saveHistory(kind, latest.current);
    }
  }, [kind]);
  useEffect(() => {
    flow.flushers.add(flush);
    return () => {
      flow.flushers.delete(flush);
      void flush();
    };
  }, [flow, flush]);
  const set = useCallback(
    (k: string, v: unknown) => {
      latest.current = { ...latest.current, [k]: v };
      dirty.current = true;
      setA(latest.current);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), DEBOUNCE_MS);
    },
    [flush],
  );
  return [a, set] as const;
}

/**
 * A text answer. It is kept in the box while typing; on blur (and on Continue) it is checked for a red-flag phrase first. A flagged text is not saved:
 * the stop opens. Otherwise it is committed to the answers.
 */
function TextAnswer({ saved, onCommit, label, multiline }: { saved: string; onCommit: (t: string) => void; label: string; multiline?: boolean }) {
  const flow = useFlow();
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? saved;
  const textRef = useRef(text);
  textRef.current = text;
  const commit = useCallback(async () => {
    const r = redFlagRecordOf(textRef.current);
    if (r) {
      await flagFromText(r.id);
      flow.stop(r.id);
      return false;
    }
    if (textRef.current !== saved) onCommit(textRef.current);
    return true;
  }, [flow, onCommit, saved]);
  useEffect(() => {
    flow.commits.add(commit);
    return () => void flow.commits.delete(commit);
  }, [flow, commit]);
  return <Input value={text} onChangeText={setDraft} onBlur={() => void commit()} multiline={multiline} accessibilityLabel={label} />;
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
          <TextAnswer key={top} saved={success[top] ?? ""} onCommit={(t) => set("success", { ...success, [top]: t })} label="What success looks like" />
        </Field>
      )}
    </View>
  );
}

function Injuries() {
  const [inj, setInj] = useState<Loaded["injuries"] | null>(null);
  const [a, set] = useAnswers("injury_story");
  const reload = useCallback(() => void loadProfile().then((l) => setInj(l.injuries)), []);
  useEffect(reload, [reload]);
  if (!inj || !a) return null;
  return (
    <View className="gap-4">
      <Field label="Your injury story" hint="What happened, when, and what it does now. Optional.">
        <TextAnswer saved={String(a.story ?? "")} onCommit={(t) => set("story", t)} label="Injury story" multiline />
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
        <TextAnswer saved={String(a.trainsNow ?? "")} onCommit={(t) => set("trainsNow", t)} label="What you train now" />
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

/** One history step's questions plus Continue: checks typed text, saves what is pending, marks the step done and moves on. */
export function HistoryStepView({ step, onDone }: { step: HistoryStep; onDone: () => void }) {
  const router = useRouter();
  const flow = useRef<Flow>({ commits: new Set(), flushers: new Set(), stop: (id) => router.replace(`/onboarding/stop?item=${id}`) });
  const next = async () => {
    for (const c of [...flow.current.commits]) if (!(await c())) return; // a flagged text opened the stop
    await Promise.all([...flow.current.flushers].map((f) => f()));
    await markDone(step);
    onDone();
  };
  return (
    <FlowCtx.Provider value={flow.current}>
      <View className="gap-4">
        {step === "goals" && <Goals />}
        {step === "injuries" && <Injuries />}
        {step === "training" && <Training />}
        {step === "daily" && <Daily />}
        {step === "timekit" && <TimeKit />}
        <Button size="xl" onPress={() => void next()}>
          <Text>Continue</Text>
        </Button>
      </View>
    </FlowCtx.Provider>
  );
}
