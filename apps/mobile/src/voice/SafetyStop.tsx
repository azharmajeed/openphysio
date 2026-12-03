import { Modal, View } from "react-native";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";

/** Pattern 4.5, as far as a mic sheet can show it: full screen in the stop colour, the advice, nothing saved. */
export function SafetyStop({ reply, onClose }: { reply: string; onClose: () => void }) {
  return (
    <Modal animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View accessibilityRole="alert" className="bg-stop flex-1 justify-center gap-5 px-6">
        <Text variant="screen-title" className="text-primary-foreground">Stop and get this checked</Text>
        <Text variant="body-large" className="text-primary-foreground">{reply}</Text>
        <Text variant="body" className="text-primary-foreground">What you said was not saved.</Text>
        <Button size="xl" variant="quiet" onPress={onClose}>
          <Text>I understand</Text>
        </Button>
      </View>
    </Modal>
  );
}
