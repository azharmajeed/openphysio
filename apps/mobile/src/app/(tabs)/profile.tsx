import { ScrollView } from "react-native";
import { Card } from "@/components/ui/card";
import { TextLink } from "@/components/TextLink";
import { AssessmentOffer } from "../welcome/AssessmentOffer";

/** Placeholder until M31 (Profile content). Temporary History link until M33. */
export default function Profile() {
  return (
    <ScrollView className="bg-background" contentContainerClassName="gap-3 p-4">
      <Card className="gap-1 px-4 py-2">
        <TextLink href="/edit-profile">Edit profile</TextLink>
        <TextLink href="/log">History</TextLink>
        <TextLink href="/progress">Progress</TextLink>
        <TextLink href="/settings">Settings</TextLink>
      </Card>
      <AssessmentOffer />
    </ScrollView>
  );
}
