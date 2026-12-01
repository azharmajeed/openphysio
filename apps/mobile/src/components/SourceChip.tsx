import { useState } from "react";
import { Pressable, View } from "react-native";
import { InfoSheet } from "@/components/InfoSheet";
import { Text } from "@/components/ui/text";

export type ReviewState = "draft" | "source-checked" | "clinician-reviewed";
export const REVIEW_LABEL: Record<ReviewState, string> = {
  draft: "Not yet reviewed",
  "source-checked": "Source checked",
  "clinician-reviewed": "Clinician reviewed",
};

type Props = { grade?: "A" | "B" | "C" | "D"; citation?: string; review: ReviewState; detail?: string };

/** Outlined chip: grade letter and short citation, or "Not yet reviewed" for draft records. Tap opens a sheet. */
export function SourceChip({ grade, citation, review, detail }: Props) {
  const [open, setOpen] = useState(false);
  const draft = review === "draft";
  const label = draft ? REVIEW_LABEL.draft : (citation ?? "Source");
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Source: ${draft ? label : `grade ${grade ?? "none"}, ${label}`}. Details`}
        className={`flex-row items-center gap-1.5 self-start rounded-full border px-2.5 py-0.5 ${draft ? "border-watch" : "border-border"}`}>
        {grade && !draft ? <Text className="font-display-bold text-xs">{grade}</Text> : null}
        <Text className={`text-xs ${draft ? "text-watch" : "text-muted-foreground"}`}>{label}</Text>
      </Pressable>
      <InfoSheet open={open} onClose={() => setOpen(false)} title="Source">
        <View className="gap-2">
          {citation ? <Text variant="body">{citation}</Text> : null}
          <Text variant="muted">Grade: {grade ?? "none yet"}</Text>
          <Text variant="muted">Review: {REVIEW_LABEL[review]}</Text>
          {detail ? <Text variant="muted">{detail}</Text> : null}
          {draft ? <Text variant="muted">This came from a record nobody has checked yet. Treat it as a suggestion.</Text> : null}
        </View>
      </InfoSheet>
    </>
  );
}
