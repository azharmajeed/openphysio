import { useRouter } from "expo-router";
import { ScrollView } from "react-native";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";

/** Every question answered with nothing that stops (a stop answer never reaches here). */
export default function Result() {
  const router = useRouter();
  return (
    <ScrollView className="bg-background" contentContainerClassName="gap-4 px-5 pb-8 pt-16">
      <Text variant="screen-title" className="pr-14">Thanks</Text>
      <Text>Nothing here stops you training on your own. Next, a few questions about you.</Text>
      <Button size="xl" onPress={() => router.replace("/onboarding/history")}>
        <Text>Continue</Text>
      </Button>
    </ScrollView>
  );
}
