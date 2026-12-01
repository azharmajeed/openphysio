import { useState } from "react";
import { Pressable, View } from "react-native";
import { InfoSheet } from "@/components/InfoSheet";
import { Text } from "@/components/ui/text";

export type Connection = "phone" | "laptop" | "ai";

/** What works per state (journeys 4.4, TP-005 10.4). */
export const CONNECTION: Record<Connection, { label: string; dot: string; works: string[] }> = {
  phone: {
    label: "On phone",
    dot: "bg-muted-foreground",
    works: [
      "Rule composer, validator and manual editor",
      "Routines, library, logging and the next-morning check",
      "Assessment with the camera and its fallbacks",
      "On-phone voice parser",
      "Cached Learn feed and cached videos",
    ],
  },
  laptop: {
    label: "Laptop",
    dot: "bg-good",
    works: ["Everything that works on the phone", "Sync with the laptop", "Learn refresh and video cache"],
  },
  ai: {
    label: "Laptop + AI",
    dot: "bg-good",
    works: [
      "Everything that works on Laptop",
      "Auto plans by AI, and Chat",
      "AI extraction and suggestions",
      "Physio report import and the live agent",
    ],
  },
};

type Props = { state: Connection; model?: string };

/** Small header badge; tap explains what works now. Takes the state as a prop, no networking. */
export function ConnectionBadge({ state, model }: Props) {
  const [open, setOpen] = useState(false);
  const c = CONNECTION[state];
  const label = state === "ai" && model ? `${c.label} · ${model}` : c.label;
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Connection: ${label}. What works now`}
        className="flex-row items-center gap-1.5 self-start py-1">
        <View className={`size-2 rounded-full ${c.dot}`} />
        <Text variant="caption" className="text-muted-foreground">
          {label}
        </Text>
      </Pressable>
      <InfoSheet open={open} onClose={() => setOpen(false)} title={label}>
        <Text variant="muted">What works right now:</Text>
        {c.works.map((w) => (
          <Text key={w} variant="body">{`•  ${w}`}</Text>
        ))}
        {state !== "ai" ? (
          <Text variant="muted">Needs the laptop and AI: Auto plans, Chat, AI suggestions, the live agent.</Text>
        ) : null}
      </InfoSheet>
    </>
  );
}
