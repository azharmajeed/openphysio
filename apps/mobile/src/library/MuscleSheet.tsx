import { useRouter } from "expo-router";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { ExerciseRow } from "./ExerciseRow";
import { cautionAreas, exercisesFor, muscleInfo, type Filters } from "./model";

type Props = {
  /** Catalogue muscle group id, or undefined when closed. */
  muscleId?: string;
  filters: Filters;
  injuries: Parameters<typeof cautionAreas>[1];
  onClose: () => void;
  /** Picking mode (routine builder): tapping a row calls this instead of opening the exercise page. */
  onPick?: (exerciseId: string) => void;
  picked?: ReadonlySet<string>;
};

/** Bottom sheet for one muscle: what it does in daily life, then the exercises that train it, primary first. */
export function MuscleSheet({ muscleId, filters, injuries, onClose, onPick, picked }: Props) {
  const router = useRouter();
  const info = muscleId ? muscleInfo(muscleId) : undefined;
  const list = muscleId ? exercisesFor(muscleId, filters) : [];
  const section = (title: string, role: "primary" | "secondary") => {
    const rows = list.filter((x) => x.role === role);
    return rows.length ? (
      <View className="mt-3">
        <Text variant="small" className="text-muted-foreground">{title}</Text>
        {rows.map(({ exercise }) => (
          <ExerciseRow key={exercise.id} exercise={exercise} caution={cautionAreas(exercise, injuries)} added={picked?.has(exercise.id)}
            onPress={() => {
              if (onPick) return onPick(exercise.id);
              onClose();
              router.push({ pathname: "/exercise/[id]", params: { id: exercise.id } });
            }}
          />
        ))}
      </View>
    ) : null;
  };
  return (
    <Modal visible={!!muscleId} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable className="flex-1 bg-black/40" onPress={onClose} accessibilityLabel="Close" />
      <View className="max-h-[80%] rounded-t-sheet bg-card p-5 pb-8">
        <Text variant="title">{info?.name}</Text>
        <ScrollView>
          {info?.dailyLife.map((t) => (
            <Text key={t} className="mt-1">{t}</Text>
          ))}
          {section("Main exercises", "primary")}
          {section("Also works it", "secondary")}
          {list.length === 0 && <Text variant="muted" className="mt-3">No exercises match these filters.</Text>}
        </ScrollView>
        <Button variant="quiet" className="mt-3" onPress={onClose}>
          <Text>Close</Text>
        </Button>
      </View>
    </Modal>
  );
}
