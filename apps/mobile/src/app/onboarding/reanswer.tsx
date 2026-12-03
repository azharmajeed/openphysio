import { useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, View } from "react-native";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { saveAnswer } from "../../onboarding/db";
import { goNext } from "../../onboarding/nav";
import { QUESTIONS } from "../../onboarding/steps";

/** "No, I didn't mean that": a stop raised from typed text is lifted only by answering that record's question again, by tap. A yes keeps the stop. */
export default function Reanswer() {
  const router = useRouter();
  const { item } = useLocalSearchParams<{ item: string }>();
  const q = QUESTIONS.find((r) => r.id === item);
  if (!q) return null;
  return (
    <ScrollView className="bg-background" contentContainerClassName="gap-4 px-5 pb-8 pt-16">
      <Text variant="screen-title" className="pr-14">Answer it again</Text>
      <Text variant="muted">Your note matched this question. Answer it as things are now.</Text>
      <Text variant="title">{q.question}</Text>
      <View className="gap-3">
        <Button size="xl" onPress={() => void saveAnswer(q.id, "yes").then(() => router.replace(`/onboarding/stop?item=${q.id}`))}>
          <Text>Yes</Text>
        </Button>
        <Button size="xl" onPress={() => void saveAnswer(q.id, "no").then(() => goNext(router))}>
          <Text>No</Text>
        </Button>
      </View>
    </ScrollView>
  );
}
