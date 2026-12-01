import type { ReactNode } from "react";
import { Modal, Pressable, View } from "react-native";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";

type Props = { open: boolean; onClose: () => void; title: string; children: ReactNode };

/** Bottom sheet for explainers (source, connection). Screens that need a routed sheet use sheetOptions instead. */
export function InfoSheet({ open, onClose, title, children }: Props) {
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable className="flex-1 bg-black/40" onPress={onClose} accessibilityLabel="Close" />
      <View className="bg-card gap-3 rounded-t-sheet p-5 pb-8">
        <Text variant="title">{title}</Text>
        {children}
        <Button variant="quiet" onPress={onClose}>
          <Text>Close</Text>
        </Button>
      </View>
    </Modal>
  );
}
