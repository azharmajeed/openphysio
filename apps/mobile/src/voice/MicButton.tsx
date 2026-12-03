import { Mic } from "lucide-react-native";
import { IconButton } from "@/components/IconButton";

/** The mic slot every input screen carries: opens that screen's MicSheet. */
export const MicButton = ({ onPress, label = "Speak" }: { onPress: () => void; label?: string }) => (
  <IconButton icon={Mic} label={label} variant="quiet" onPress={onPress} />
);
