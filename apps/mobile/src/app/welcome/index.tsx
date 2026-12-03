import { useRouter } from "expo-router";
import { ClipboardList, Dumbbell, type LucideIcon } from "lucide-react-native";
import { Pressable, ScrollView } from "react-native";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { setPath } from "./db";

function Door({ icon, title, body, onPress }: { icon: LucideIcon; title: string; body: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title}>
      <Card className="gap-2 px-5 py-5">
        <Icon as={icon} className="text-primary size-7" />
        <Text variant="title">{title}</Text>
        <Text variant="muted">{body}</Text>
      </Card>
    </Pressable>
  );
}

/** First launch: two equal doors, neither locks anything (P11). */
export default function Welcome() {
  const router = useRouter();
  return (
    <ScrollView className="bg-background" contentContainerClassName="gap-4 px-5 pb-8 pt-16">
      <Text variant="screen-title" className="pr-14">Welcome to OpenPhysio</Text>
      <Text variant="muted" className="pr-14">Pick a start. You can switch any time and nothing is locked.</Text>
      <Door
        icon={ClipboardList}
        title="Get a plan"
        body="Answer a few questions about you and any injury, and get a plan that fits."
        onPress={() => void setPath("plan").then(() => router.replace("/(tabs)/profile"))}
      />
      <Door
        icon={Dumbbell}
        title="Explore on my own"
        body="Browse exercises by muscle, learn what they do and build your own routines."
        onPress={() => void setPath("free").then(() => router.replace("/welcome/hurting"))}
      />
    </ScrollView>
  );
}
