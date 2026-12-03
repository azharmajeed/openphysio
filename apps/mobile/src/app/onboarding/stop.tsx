import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { lockState } from "../../lib/planlockdb";
import { QUESTIONS } from "../../onboarding/steps";

/** Safety stop (pattern 4.5): full screen in the stop colour. Plain words, no diagnosis; the record is named. */
export default function Stop() {
  const router = useRouter();
  const { item } = useLocalSearchParams<{ item: string }>();
  const q = QUESTIONS.find((r) => r.id === item);
  const [fromText, setFromText] = useState(false);
  useEffect(() => void lockState().then((l) => setFromText(!!item && l.text.has(item))), [item]);
  if (!q) return null;
  return (
    <View className="flex-1 bg-stop">
      <ScrollView contentContainerClassName="gap-4 px-5 pb-8 pt-16">
        <Text variant="screen-title" className="text-primary-foreground">Please stop and get this checked first</Text>
        <Text className="font-body-bold text-primary-foreground">What was noticed</Text>
        <Text className="text-primary-foreground">{fromText ? `Your note matches this question: "${q.question}"` : `You answered yes to: "${q.question}"`}</Text>
        <Text className="font-body-bold text-primary-foreground">What to do</Text>
        <Text className="text-primary-foreground">{q.advice}</Text>
        <Text className="text-primary-foreground">Plans made by the app stay paused until you record that a doctor or physio has cleared you. Logging what you have done still works.</Text>
        <Text variant="caption" className="text-primary-foreground">{`Safety record: ${q.id}, evidence grade ${q.grade}${q.review.state === "draft" ? ", not yet reviewed" : ""}`}</Text>
        <View className="gap-3 pt-2">
          <Button size="xl" variant="outline" onPress={() => router.push(`/onboarding/clearance?item=${q.id}`)}>
            <Text>I have been cleared by a doctor or physio</Text>
          </Button>
          {fromText && (
            <Button size="xl" variant="outline" onPress={() => router.push(`/onboarding/reanswer?item=${q.id}`)}>
              <Text>No, I didn't mean that</Text>
            </Button>
          )}
          <Button size="xl" variant="outline" onPress={() => router.replace("/(tabs)")}>
            <Text>I'll check first</Text>
          </Button>
        </View>
      </ScrollView>
    </View>
  );
}
