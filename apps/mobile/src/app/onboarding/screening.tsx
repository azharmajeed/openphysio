import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { confirmedIds, isStop, shortPrefill } from "../../lib/planlock";
import { screeningAnswers } from "../../lib/planlockdb";
import { saveAnswer, whereNext } from "../../onboarding/db";
import { QUESTIONS } from "../../onboarding/steps";

/**
 * One question per screen from the K27 records, tap Yes or No. Each answer is saved at once; coming back resumes at the first one not answered here.
 * Short-check answers are shown pre-filled (highlighted) and asked in sequence: keep or change; the latest answer counts and a yes stops.
 */
export default function Screening() {
  const router = useRouter();
  const [at, setAt] = useState<number | null>(null);
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const [prefill, setPrefill] = useState<ReadonlyMap<string, unknown>>(new Map());
  useEffect(() => {
    void whereNext().then(async (w) => {
      if (w.to === "stop") router.replace(`/onboarding/stop?item=${w.itemId}`);
      else if (w.to !== "screening") router.replace("/onboarding/result");
      else {
        const all = await screeningAnswers();
        const d = confirmedIds(all);
        setDone(d);
        setPrefill(shortPrefill(all));
        setAt(QUESTIONS.findIndex((q) => !d.has(q.id)));
      }
    });
  }, [router]);
  if (at === null) return null;
  const q = QUESTIONS[at]!;
  const pre = prefill.get(q.id);
  const answer = async (a: "yes" | "no") => {
    await saveAnswer(q.id, a);
    const next = QUESTIONS.findIndex((x, n) => n > at && !done.has(x.id));
    if (isStop(q, a)) router.replace(`/onboarding/stop?item=${q.id}`);
    else if (next >= 0) setAt(next);
    else router.replace("/onboarding/result");
  };
  return (
    <ScrollView className="bg-background" contentContainerClassName="gap-4 px-5 pb-8 pt-16">
      <Text variant="caption" className="text-muted-foreground">{`Safety question ${at + 1} of ${QUESTIONS.length}`}</Text>
      <Text variant="title">{q.question}</Text>
      {pre !== undefined && <Text variant="muted">{`You answered ${pre === "yes" ? "Yes" : "No"} in the short check. Keep it or change it.`}</Text>}
      {/* VC1: the mic slot for a spoken answer goes here; it will show a pending yes or no to confirm. */}
      <View className="gap-3">
        {(["yes", "no"] as const).map((a) => (
          <Button
            key={a}
            size="xl"
            variant={pre === undefined || pre === a ? "default" : "outline"}
            accessibilityState={{ selected: pre === a }}
            onPress={() => void answer(a)}
          >
            <Text>{a === "yes" ? "Yes" : "No"}</Text>
          </Button>
        ))}
      </View>
      <Button variant="quiet" size="lg" onPress={() => router.replace("/(tabs)")}>
        <Text>Pause and come back later</Text>
      </Button>
    </ScrollView>
  );
}
