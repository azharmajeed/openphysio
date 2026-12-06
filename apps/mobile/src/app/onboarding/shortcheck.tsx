import { allRecords } from "@openphysio/knowledge";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { shortCheckItems, shortCheckResult, type ShortAnswer } from "../../lib/planlock";
import { markShortCheckSeen } from "../../lib/planlockdb";
import { saveAnswer } from "../../onboarding/db";

const ITEMS = shortCheckItems(allRecords.screeningItems);
const CHOICES: [ShortAnswer, string][] = [
  ["yes", "Yes"],
  ["no", "No"],
  ["skip", "Skip"],
];

/**
 * D-27 short check: one screen, once, before the first app-made plan. Each question Yes / No / Skip; Continue always works and the plan is made
 * either way. A yes takes the usual stop path. Answers are saved as screening answers; the full screening shows them pre-filled.
 * `then`: plan (make the plan on Plan), back (return to the caller), anything else goes on to the full screening (Get a plan route).
 */
export default function ShortCheck() {
  const router = useRouter();
  const { then } = useLocalSearchParams<{ then?: string }>();
  const [picked, setPicked] = useState<Record<string, ShortAnswer>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const go = async () => {
    setBusy(true);
    setErr("");
    try {
      const r = shortCheckResult(ITEMS, picked);
      for (const a of r.save) await saveAnswer(a.itemId, a.answer); // answers first, then "seen"
      await markShortCheckSeen();
      if (r.stopId) router.replace(`/onboarding/stop?item=${r.stopId}`);
      else if (then === "plan") router.dismissTo("/(tabs)/plan?make=1");
      else if (then === "back") router.back();
      else router.replace("/onboarding/screening");
    } catch (e) {
      setErr(`Your answers could not be saved. Try again. (${e instanceof Error ? e.message : String(e)})`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <ScrollView className="bg-background" contentContainerClassName="gap-4 px-5 pb-8 pt-16">
      <Text variant="screen-title" className="pr-14">Before your first plan</Text>
      <Text variant="muted">{`${ITEMS.length} quick safety questions. Answer what you can, or skip any: you get a plan either way. A yes pauses plans made by the app until a doctor or physio has cleared you.`}</Text>
      {ITEMS.map((q) => (
        <Card key={q.id} className="gap-3 px-4 py-4">
          <Text>{q.question}</Text>
          <View className="flex-row gap-2">
            {CHOICES.map(([a, label]) => {
              const on = picked[q.id] === a; // nothing picked counts as a skip
              return (
                <Button
                  key={a}
                  size="sm"
                  variant={on ? "default" : "outline"}
                  accessibilityLabel={`${label}: ${q.question}`}
                  accessibilityState={{ selected: on }}
                  onPress={() => setPicked({ ...picked, [q.id]: a })}
                >
                  <Text>{label}</Text>
                </Button>
              );
            })}
          </View>
        </Card>
      ))}
      {err !== "" && <Text className="text-stop">{err}</Text>}
      <Button size="xl" disabled={busy} onPress={() => void go()}>
        <Text>Continue</Text>
      </Button>
    </ScrollView>
  );
}
