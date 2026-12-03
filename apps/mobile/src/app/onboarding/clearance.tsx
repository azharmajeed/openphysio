import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { clearanceProblem, latestStopAt } from "../../lib/planlock";
import { lockedNow, screeningAnswers } from "../../lib/planlockdb";
import { saveAnswer, saveClearance } from "../../onboarding/db";
import { goNext } from "../../onboarding/nav";
import { QUESTIONS } from "../../onboarding/steps";
import { Field } from "../../profile/Field";
import { today } from "../../profile/model";

/** Lifting a stop (P8): ask the triggering question again by tap, then date, who and an optional note. A yes keeps the stop. */
export default function Clearance() {
  const router = useRouter();
  const { item } = useLocalSearchParams<{ item?: string }>();
  const [id, setId] = useState(item);
  const [again, setAgain] = useState<"yes" | "no" | null>(null);
  const [date, setDate] = useState(today());
  const [by, setBy] = useState("");
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [stopAt, setStopAt] = useState<number>();
  useEffect(() => {
    if (!id) void lockedNow().then((l) => (l[0] ? setId(l[0].id) : router.replace("/onboarding")));
  }, [id, router]);
  const q = QUESTIONS.find((r) => r.id === id);
  useEffect(() => {
    if (q) void screeningAnswers().then((a) => setStopAt(latestStopAt(q, a)));
  }, [q]);
  if (!q) return null;
  return (
    <ScrollView className="bg-background" contentContainerClassName="gap-4 px-5 pb-8 pt-16" keyboardShouldPersistTaps="handled">
      <Text variant="screen-title" className="pr-14">Record your clearance</Text>
      <Text variant="muted">First, answer the question that stopped you again, as things are now.</Text>
      <Text variant="title">{q.question}</Text>
      <View className="flex-row gap-3">
        <Button size="xl" className="flex-1" onPress={() => void saveAnswer(q.id, "yes").then(() => setAgain("yes"))}>
          <Text>Yes</Text>
        </Button>
        <Button size="xl" className="flex-1" onPress={() => setAgain("no")}>
          <Text>No</Text>
        </Button>
      </View>
      {again === "yes" && <Text className="text-stop">Then the stop stays. Please see a doctor or physio first.</Text>}
      {again === "no" && (
        <View className="gap-4">
          <Field label="Date you were cleared" hint="YYYY-MM-DD">
            <Input value={date} onChangeText={setDate} accessibilityLabel="Date cleared" />
          </Field>
          <Field label="Who cleared you" hint="For example your doctor's or physio's name.">
            <Input value={by} onChangeText={setBy} accessibilityLabel="Who cleared you" />
          </Field>
          <Field label="Note (optional)">
            <Input value={note} onChangeText={setNote} accessibilityLabel="Clearance note" />
          </Field>
          {problem && <Text className="text-stop">{problem}</Text>}
          <Button
            size="xl"
            onPress={() => {
              const p = clearanceProblem(date, by, Date.now(), stopAt);
              setProblem(p);
              if (!p) void saveClearance(q.id, "no", by, date, note).then(() => goNext(router));
            }}>
            <Text>Save clearance</Text>
          </Button>
        </View>
      )}
      <Button variant="quiet" size="lg" onPress={() => router.back()}>
        <Text>Back</Text>
      </Button>
    </ScrollView>
  );
}
