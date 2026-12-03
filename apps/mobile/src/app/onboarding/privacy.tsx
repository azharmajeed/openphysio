import { useRouter } from "expo-router";
import { ScrollView } from "react-native";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";

export default function Privacy() {
  const router = useRouter();
  return (
    <ScrollView className="bg-background" contentContainerClassName="gap-4 px-5 pb-8 pt-16">
      <Text variant="screen-title" className="pr-14">Your privacy</Text>
      <Text>Your health data stays on this phone and your laptop. Camera video never leaves the phone. AI is off until you switch it on.</Text>
      <Button size="xl" onPress={() => router.push("/onboarding/screening")}>
        <Text>Continue</Text>
      </Button>
    </ScrollView>
  );
}
