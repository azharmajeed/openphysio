import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import type { LibraryExercise } from "@openphysio/catalog";
import { BodyMap } from "@/components/BodyMap";
import { DosePill } from "@/components/DosePill";
import { formatRest } from "@/components/dose";
import { MediaFrame } from "@/components/MediaFrame";
import { SourceChip } from "@/components/SourceChip";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { loadProfile, type Injury, type Profile } from "../profile/db";
import { humanizeId } from "../profile/model";
import { cautionFor, detailFor, type Chip } from "./detail";
import { muscleInfo } from "./model";
import { addToRoutine, ROUTINES_READY } from "./routine";

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <View className="gap-1">
    <Text variant="small" className="uppercase text-muted-foreground">{title}</Text>
    {children}
  </View>
);

const Chips = ({ list }: { list: Chip[] }) =>
  list.length ? (
    <View className="flex-row flex-wrap gap-2">
      {list.map((s) => (
        <SourceChip key={s.id} grade={s.grade} citation={s.label} review={s.review} detail={s.detail} />
      ))}
    </View>
  ) : null;

/** An easier or harder version: tap to open its page. */
function Version({ label, exercise }: { label: string; exercise: LibraryExercise }) {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/exercise/[id]", params: { id: exercise.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${label} version: ${exercise.name}`}
      className="min-h-12 flex-row items-center justify-between border-t border-border py-3 active:bg-muted">
      <Text className="font-body-medium">{exercise.name}</Text>
      <Text variant="muted">{label}</Text>
    </Pressable>
  );
}

/** Exercise page: demo, what it does, muscles, how, mistakes, versions, usual dose; a caution band and safer swap only with a conflicting injury. */
export default function ExerciseDetail({ id }: { id: string }) {
  const router = useRouter();
  const [state, setState] = useState<{ injuries: Injury[]; profile: Profile }>();
  useEffect(() => {
    loadProfile().then((p) => setState({ injuries: p.injuries, profile: p.profile }), () => {});
  }, []);
  const d = detailFor(id, { injured: state?.injuries.some((i) => i.status !== "resolved" && i.deletedAt == null), experience: state?.profile.experience });
  if (!d) return <Text className="p-5" variant="muted">This exercise is not in the library.</Text>;
  const caution = state ? cautionFor(id, state.injuries, state.profile) : undefined;
  const name = (m: string) => muscleInfo(m).name;
  const e = d.exercise;
  return (
    <ScrollView className="flex-1" contentContainerClassName="gap-5 px-5 pb-10 pt-3">
      <MediaFrame exerciseId={id} />
      <Text variant="screen-title">{e.name}</Text>

      {caution && (
        <View className="gap-2 rounded-card border border-watch p-4" accessibilityRole="alert">
          <Text className="font-body-medium text-watch">
            Caution with your {caution.areas.map((a) => humanizeId(a).toLowerCase()).join(", ") || "injured"} injury
          </Text>
          <Text>{caution.reason}</Text>
          <Chips list={caution.chips} />
          {caution.swap && (
            <Pressable
              onPress={() => router.push({ pathname: "/exercise/[id]", params: { id: caution.swap!.id } })}
              accessibilityRole="button"
              accessibilityLabel={`Safer swap: ${caution.swap.name}`}
              className="min-h-11 justify-center">
              <Text className="underline">Safer swap: {caution.swap.name}</Text>
            </Pressable>
          )}
        </View>
      )}

      {d.purpose && (
        <Section title="What it does">
          <Text>{d.purpose.text}</Text>
          <Chips list={d.purpose.chips} />
        </Section>
      )}

      <Section title="Muscles">
        <View className="flex-row justify-around">
          {(["front", "back"] as const).map((v) => (
            <BodyMap key={v} view={v} primary={d.primary} secondary={d.secondary} height={200} />
          ))}
        </View>
        <Text>Main: {d.primary.map(name).join(", ") || "whole body"}</Text>
        {d.secondary.length > 0 && <Text variant="muted">Also: {d.secondary.map(name).join(", ")}</Text>}
      </Section>

      {d.dose && (
        <Section title="What usually works">
          <View className="flex-row items-center gap-3">
            <DosePill sets={d.dose.sets} amount={d.dose.amount} unit={d.dose.unit} />
            {d.dose.restSec ? <Text variant="muted">{formatRest(d.dose.restSec)}</Text> : null}
          </View>
          {d.dose.draft && <Text variant="muted">Not yet reviewed</Text>}
          <Chips list={d.dose.chips} />
        </Section>
      )}

      {d.cues.length > 0 && (
        <Section title="How">
          {d.cues.map((c) => (
            <Text key={c}>{c}</Text>
          ))}
        </Section>
      )}

      {d.mistakes.length > 0 && (
        <Section title="Common mistakes">
          {d.mistakes.map((m) => (
            <View key={m.description}>
              <Text>{m.description}</Text>
              {m.fix ? <Text variant="muted">Fix: {m.fix}</Text> : null}
            </View>
          ))}
        </Section>
      )}

      {(d.easier || d.harder) && (
        <Section title="Other versions">
          {d.easier && <Version label="Easier" exercise={d.easier} />}
          {d.harder && <Version label="Harder" exercise={d.harder} />}
        </Section>
      )}

      <Section title="Sources">
        <Chips list={d.sources} />
        {e.credit && <Text variant="muted">{e.credit.attribution}</Text>}
      </Section>

      <Button disabled={!ROUTINES_READY} onPress={() => addToRoutine(id)}>
        <Text>Add to routine</Text>
      </Button>
      {!ROUTINES_READY && <Text variant="muted" className="-mt-3">Routines arrive in the next update</Text>}
    </ScrollView>
  );
}
