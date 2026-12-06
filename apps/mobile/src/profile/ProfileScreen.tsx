import { SEXES, type Experience, type Sex } from "@openphysio/core";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState, type ComponentRef } from "react";
import { ScrollView, View } from "react-native";
import { Choice } from "@/components/Choice";
import { TextLink } from "@/components/TextLink";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { PlanningPausedError, ShortCheckNeededError } from "../lib/planlock";
import { previewPlan } from "../lib/plandb";
import { PausedBanner } from "../onboarding/PausedBanner";
import { AssessmentOffer } from "../app/welcome/AssessmentOffer";
import { loadProfile, saveProfile, saveWeight } from "./db";
import { Field } from "./Field";
import { GoalsSection } from "./GoalsSection";
import { InjuriesSection } from "./InjuriesSection";
import { MultiChoice } from "./MultiChoice";
import { diffPlans, equipmentOptions, humanizeId, noChange, weekdayOptions, type PlanDiff } from "./model";

type Loaded = Awaited<ReturnType<typeof loadProfile>>;

const EXPERIENCE: { id: Experience; label: string }[] = [
  { id: "new", label: "New to training" },
  { id: "some", label: "Some experience" },
  { id: "experienced", label: "Experienced" },
];
const SESSION_MINUTES = [20, 30, 45, 60, 90].map((m) => ({ id: m, label: `${m} min` }));
const SEX = SEXES.map((s) => ({ id: s, label: humanizeId(s) }));
const num = (s: string) => {
  const n = parseFloat(s.replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

const lines = (d: PlanDiff) => [
  ...d.added.map((s) => `Added: ${s.title} on ${s.date}`),
  ...d.removed.map((s) => `Removed: ${s.title} on ${s.date}`),
  ...d.moved.map((m) => `Moved: ${m.to.title} from ${m.from.date} to ${m.to.date}`),
  ...d.changed.map((s) => `Changed: ${s.title} on ${s.date}`),
];

/** What the saved changes would do to the open sessions. TODO(M32): open the proposal review (before/after, validator, Apply) instead of this text. */
export function Changes({ saved }: { saved: number }) {
  const router = useRouter();
  const [out, setOut] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const show = async () => {
    setBusy(true);
    try {
      const { before, after } = await previewPlan();
      const d = diffPlans(before, after);
      setOut(noChange(d) ? ["Your plan stays the same."] : lines(d));
    } catch (e) {
      if (e instanceof ShortCheckNeededError) router.push("/onboarding/shortcheck?then=back"); // once, before the first plan (D-27)
      else setOut(e instanceof PlanningPausedError ? [e.message] : ["The plan checks could not build a week from this profile yet.", e instanceof Error ? e.message : String(e)]);
    }
    setBusy(false);
  };
  return (
    <Card key={saved} className="gap-2 px-4 py-4">
      <Text className="font-body-bold">Saved</Text>
      <Text variant="muted">Your plan is not changed until you apply a proposal. Next week's review uses this profile either way.</Text>
      <Button size="lg" disabled={busy} onPress={() => void show()}>
        <Text>{busy ? "Working it out..." : "See what changes"}</Text>
      </Button>
      {out && (
        <View accessibilityLabel="What changes" className="gap-1">
          <Text className="font-body-bold">What changes</Text>
          {out.map((l) => (
            <Text key={l} variant="muted">{l}</Text>
          ))}
        </View>
      )}
    </Card>
  );
}

export function ProfileScreen() {
  const [p, setP] = useState<Loaded | null>(null);
  const [saved, setSaved] = useState(0);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [name, setName] = useState("");
  const [birth, setBirth] = useState("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const reload = useCallback(async () => {
    const l = await loadProfile();
    setP(l);
    setName(l.profile.name);
    setBirth(l.profile.birthYear?.toString() ?? "");
    setHeight(l.profile.heightCm?.toString() ?? "");
    setWeight(l.weightKg?.toString() ?? "");
  }, []);
  useFocusEffect(useCallback(() => void reload(), [reload]));
  if (!p) return null;
  const pr = p.profile;
  /** Saves, reloads and offers "See what changes". */
  const change = (patch: Parameters<typeof saveProfile>[0]) =>
    void saveProfile(patch).then(reload).then(() => setSaved((n) => n + 1));
  /** The injury list sits low on the page, so go back up to where "See what changes" appears. */
  const injurySaved = () =>
    void reload().then(() => {
      setSaved((n) => n + 1);
      scroll.current?.scrollTo({ y: 0 });
    });
  const saveAbout = async () => {
    await saveProfile({ name: name.trim(), birthYear: num(birth), heightCm: num(height) });
    const kg = num(weight);
    if (kg !== null) await saveWeight(kg, p.weightKg);
    await reload();
  };
  return (
    <ScrollView ref={scroll} className="bg-background" contentContainerClassName="gap-5 p-4 pb-10" keyboardShouldPersistTaps="handled">
      <PausedBanner />
      {saved > 0 && <Changes saved={saved} />}

      <GoalsSection ranked={pr.goals} onChange={(goals) => change({ goals })} />
      <InjuriesSection injuries={p.injuries} onSaved={injurySaved} />

      <View className="gap-3">
        <Text variant="title">Schedule</Text>
        <Field label="Training days" hint="None selected means any day.">
          <MultiChoice options={weekdayOptions} value={pr.trainingDays} onChange={(trainingDays) => change({ trainingDays })} label="Training days" />
        </Field>
        <Field label="Session length">
          <Choice options={SESSION_MINUTES} value={pr.sessionMinutes} onChange={(sessionMinutes) => change({ sessionMinutes })} label="Session length" />
        </Field>
        <Field label="Pool days">
          <MultiChoice options={weekdayOptions} value={pr.poolDays} onChange={(poolDays) => change({ poolDays })} label="Pool days" />
        </Field>
      </View>

      <View className="gap-3">
        <Text variant="title">Equipment and experience</Text>
        <Field label="Equipment">
          <MultiChoice options={equipmentOptions} value={pr.equipment} onChange={(equipment) => change({ equipment })} label="Equipment" />
        </Field>
        <Field label="Experience">
          <Choice options={EXPERIENCE} value={pr.experience} onChange={(experience) => change({ experience })} label="Experience" />
        </Field>
      </View>

      <View className="gap-3">
        <Text variant="title">About you</Text>
        <Field label="Name">
          <Input value={name} onChangeText={setName} accessibilityLabel="Name" />
        </Field>
        <Field label="Birth year">
          <Input value={birth} onChangeText={setBirth} keyboardType="number-pad" accessibilityLabel="Birth year" />
        </Field>
        <Field label="Sex">
          <Choice options={SEX} value={pr.sex} onChange={(sex: Sex) => change({ sex })} label="Sex" />
        </Field>
        <Field label="Height (cm)">
          <Input value={height} onChangeText={setHeight} keyboardType="decimal-pad" accessibilityLabel="Height" />
        </Field>
        <Field label="Weight (kg)">
          <Input value={weight} onChangeText={setWeight} keyboardType="decimal-pad" accessibilityLabel="Weight" />
        </Field>
        <Button size="lg" variant="quiet" onPress={() => void saveAbout()}>
          <Text>Save about you</Text>
        </Button>
      </View>

      <View className="gap-1">
        <Text variant="title">You</Text>
        <Card className="gap-1 px-4 py-2">
          <TextLink href="/progress">Progress</TextLink>
          <TextLink href="/log">History</TextLink>
        </Card>
        <AssessmentOffer />
      </View>

      <View className="gap-1">
        <Text variant="title">Settings</Text>
        <Card className="gap-1 px-4 py-2">
          <TextLink href="/settings">Appearance and server</TextLink>
          <TextLink href="/health">Import band data</TextLink>
          <TextLink href="/scan">Import scan</TextLink>
        </Card>
      </View>
    </ScrollView>
  );
}
