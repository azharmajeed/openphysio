import { useRouter } from "expo-router";
import { View } from "react-native";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";

/** Demo of the sheet pattern: a formSheet route with full-width actions (sheetOptions in components/sheet.ts). */
export default function GallerySheet() {
  const router = useRouter();
  return (
    <View className="bg-background flex-1 gap-4 p-4">
      <Text variant="large">Sheet</Text>
      <Text variant="muted">Sheets and forms are where full-width buttons belong.</Text>
      <Button className="w-full" size="lg" onPress={() => router.back()}>
        <Text>Done</Text>
      </Button>
    </View>
  );
}
