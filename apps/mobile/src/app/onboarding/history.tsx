import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ScrollView } from "react-native";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { loadHistory } from "../../onboarding/db";
import { goNext } from "../../onboarding/nav";
import { HistoryStepView, STEP_TITLE } from "../../onboarding/HistorySteps";
import { HISTORY_STEPS, type HistoryStep } from "../../onboarding/steps";

/** History (J1 steps 7 to 13): one topic per screen. Each answer is saved as given; coming back opens the first step not finished, with its answers filled in. */
export default function History() {
  const router = useRouter();
  const [step, setStep] = useState<HistoryStep | null>(null);
  const next = useCallback(async () => {
    const done = ((await loadHistory("progress")).done as string[] | undefined) ?? [];
    const s = HISTORY_STEPS.find((h) => !done.includes(h));
    if (s) setStep(s);
    else await goNext(router);
  }, [router]);
  useEffect(() => void next(), [next]);
  if (!step) return null;
  return (
    <ScrollView className="bg-background" contentContainerClassName="gap-4 px-5 pb-8 pt-16" keyboardShouldPersistTaps="handled">
      <Text variant="caption" className="text-muted-foreground">{`Your story, step ${HISTORY_STEPS.indexOf(step) + 1} of ${HISTORY_STEPS.length}`}</Text>
      <Text variant="screen-title" className="pr-14">{STEP_TITLE[step]}</Text>
      <HistoryStepView key={step} step={step} onDone={() => void next()} />
      <Button variant="quiet" size="lg" onPress={() => router.replace("/(tabs)")}>
        <Text>Pause and come back later</Text>
      </Button>
    </ScrollView>
  );
}
