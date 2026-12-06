import { Image } from "expo-image";
import { Pressable, View } from "react-native";
import type { BodyArea } from "@openphysio/core";
import type { LibraryExercise } from "@openphysio/catalog";
import { Text } from "@/components/ui/text";
import { demoFor } from "../components/media";
import { mediaFiles } from "../components/mediaMap.gen";
import { humanizeId } from "../profile/model";

type Props = {
  exercise: LibraryExercise;
  /** Body areas of an active injury this exercise stresses: shown as a caution, the row stays. */
  caution?: BodyArea[];
  /** M41 passes this to open the exercise page. Without it the row is plain. */
  onPress?: () => void;
  /** Picking mode: this exercise is already in the routine. */
  added?: boolean;
};

/** Small demo thumbnail: first bundled frame (works offline), else a plain tile. The panel stays light in both themes. */
function Thumb({ id }: { id: string }) {
  const d = demoFor(id);
  const file = d.kind === "pair" || d.kind === "gif" || d.kind === "image" ? d.files[0] : undefined;
  return (
    <View className="size-14 overflow-hidden rounded-chip border border-border bg-[#FFFFFF] dark:bg-[#E9EEEA]" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {file ? <Image source={mediaFiles[file]} contentFit="contain" autoplay={false} style={{ flex: 1 }} /> : null}
    </View>
  );
}

/** One exercise in the library: thumbnail, name, equipment, injury caution. */
export function ExerciseRow({ exercise, caution = [], onPress, added }: Props) {
  const body = (
    <>
      <Thumb id={exercise.id} />
      <View className="flex-1">
        <Text className="font-body-medium">{exercise.name}</Text>
        <Text variant="muted">{exercise.equipment.map(humanizeId).join(", ")}</Text>
        {caution.length > 0 && <Text className="text-[13px] text-watch">Caution with your {caution.map((a) => humanizeId(a).toLowerCase()).join(", ")} injury</Text>}
      </View>
      {added && <Text className="font-body-medium">Added</Text>}
    </>
  );
  const cls = "min-h-[72px] flex-row items-center gap-3 border-t border-border py-2";
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" className={`${cls} active:bg-muted`}>
      {body}
    </Pressable>
  ) : (
    <View className={cls}>{body}</View>
  );
}
