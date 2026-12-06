import { getExercise, type Equipment } from "@openphysio/catalog";
import { useFocusEffect, useRouter } from "expo-router";
import { ArrowDown, ArrowUp, Play, Plus, Trash2 } from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { DosePill } from "@/components/DosePill";
import { formatRest } from "@/components/dose";
import { IconButton } from "@/components/IconButton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { cautionFor, routineVerdict, type Caution } from "../library/detail";
import { loadProfile, type Injury, type Profile } from "../profile/db";
import { humanizeId } from "../profile/model";
import { deleteRoutine, dismiss, dismissedFor, getRoutine, lastTrained, saveRoutine, startRoutine, type Routine } from "./db";
import { DoseEditor } from "./DoseEditor";
import { defaultItem, move, toProposalItems, type RoutineItem } from "./model";
import { suggest, type Suggestion } from "./suggest";

type Ctx = { injuries: Injury[]; profile: Profile; lastTrained: Record<string, number> };

/** Routine builder: rows with the dose pill, reorder, delete; cautions and safer swaps for injured areas; suggestions; Start in the session player. */
export default function Builder({ id }: { id: string }) {
  const router = useRouter();
  const [r, setR] = useState<Routine | null>();
  const [ctx, setCtx] = useState<Ctx>();
  const [edit, setEdit] = useState<number>();
  const [confirm, setConfirm] = useState(false);
  const [stop, setStop] = useState<string[]>([]);
  const [tick, setTick] = useState(0); // bumps when a suggestion is dismissed

  useFocusEffect(
    useCallback(() => {
      void getRoutine(id).then((x) => setR(x ?? null));
      void Promise.all([loadProfile(), lastTrained()]).then(([p, l]) => setCtx({ injuries: p.injuries, profile: p.profile, lastTrained: l }), () => {});
    }, [id]),
  );

  const items = r?.items ?? [];
  const cautions = useMemo(() => {
    const out: Record<string, Caution> = {};
    if (ctx) for (const i of items) { const c = cautionFor(i.exerciseId, ctx.injuries, ctx.profile); if (c) out[i.exerciseId] = c; }
    return out;
  }, [items, ctx]);
  const suggestions = useMemo<Suggestion[]>(
    () => (ctx && r ? suggest(items, { now: Date.now(), lastTrained: ctx.lastTrained, equipment: (ctx.profile.equipment ?? []) as Equipment[], injuries: ctx.injuries, dismissed: dismissedFor(id) }) : []),
    [items, ctx, r, id, tick],
  );

  if (r === undefined) return null;
  if (r === null) return <Text className="p-5" variant="muted">This routine no longer exists.</Text>;

  const setItems = (next: RoutineItem[]) => {
    setR({ ...r, items: next });
    void saveRoutine(id, { items: next });
  };
  const add = (exerciseId: string) => {
    const item = defaultItem(exerciseId);
    if (item && !items.some((i) => i.exerciseId === exerciseId)) setItems([...items, item]);
  };
  const swap = (i: number, to: string) => {
    const item = defaultItem(to);
    if (item && !items.some((x) => x.exerciseId === to)) setItems(items.map((x, n) => (n === i ? item : x)));
  };

  const start = async () => {
    // routine mode: cautions never block; only a red flag does
    const v = ctx && items.length ? routineVerdict(toProposalItems(items), ctx.injuries, ctx.profile) : undefined;
    if (v?.verdict === "blocked") return setStop(v.issues.map((x) => x.message));
    setStop([]);
    router.push(`/session/${await startRoutine({ ...r, items })}`);
  };

  return (
    <ScrollView className="flex-1" contentContainerClassName="gap-4 px-5 pb-10 pt-3" keyboardShouldPersistTaps="handled">
      <Input defaultValue={r.name} onEndEditing={(e) => void saveRoutine(id, { name: e.nativeEvent.text })} accessibilityLabel="Routine name" placeholder="Routine name" />

      {items.length === 0 && <Text variant="muted">Nothing here yet. Add exercises from the library.</Text>}
      {items.map((i, n) => {
        const e = getExercise(i.exerciseId);
        const c = cautions[i.exerciseId];
        return (
          <Card key={i.exerciseId} className="gap-3 px-4 py-3">
            <Pressable onPress={() => router.push({ pathname: "/exercise/[id]", params: { id: i.exerciseId } })} accessibilityRole="button" accessibilityLabel={`${e?.name ?? i.exerciseId}, open exercise page`}>
              <Text className="font-body-medium">{e?.name ?? i.exerciseId}</Text>
            </Pressable>
            <View className="flex-row items-center gap-3">
              <DosePill sets={i.sets} amount={i.amount} unit={i.unit} onEdit={() => setEdit(n)} />
              <Text variant="muted" className="flex-1">{formatRest(i.restSec)}</Text>
              <IconButton icon={ArrowUp} label={`Move ${e?.name} up`} disabled={n === 0} onPress={() => setItems(move(items, n, -1))} />
              <IconButton icon={ArrowDown} label={`Move ${e?.name} down`} disabled={n === items.length - 1} onPress={() => setItems(move(items, n, 1))} />
              <IconButton icon={Trash2} label={`Remove ${e?.name}`} onPress={() => setItems(items.filter((_, k) => k !== n))} />
            </View>
            {c && (
              <View className="gap-1 rounded-card border border-watch p-3" accessibilityRole="alert">
                <Text className="font-body-medium text-watch">Caution with your {c.areas.map((a) => humanizeId(a).toLowerCase()).join(", ") || "injured"} injury</Text>
                <Text>{c.reason}</Text>
                {c.swap && (
                  <Pressable onPress={() => swap(n, c.swap!.id)} accessibilityRole="button" accessibilityLabel={`Swap to ${c.swap.name}`} className="min-h-11 justify-center">
                    <Text className="underline">Swap to the safer {c.swap.name}</Text>
                  </Pressable>
                )}
              </View>
            )}
          </Card>
        );
      })}

      <Button variant="outline" onPress={() => router.push({ pathname: "/routine/pick", params: { routineId: id } })}>
        <Icon as={Plus} className="size-4" />
        <Text>Add exercise</Text>
      </Button>

      {suggestions.length > 0 && (
        <View className="gap-2">
          <Text variant="small" className="uppercase text-muted-foreground">Suggestions</Text>
          {suggestions.map((s) => (
            <Card key={s.id} className="gap-2 px-4 py-3">
              <Text>{s.reason}</Text>
              <Text variant="muted">
                Grade {s.grade}{s.review === "draft" ? ", not yet reviewed" : ""}
              </Text>
              <View className="flex-row gap-2">
                <Button size="sm" onPress={() => { add(s.add); dismiss(id, s.id); setTick(tick + 1); }}>
                  <Text>Add {getExercise(s.add)?.name}</Text>
                </Button>
                <Button size="sm" variant="ghost" onPress={() => { dismiss(id, s.id); setTick(tick + 1); }}>
                  <Text>Dismiss</Text>
                </Button>
              </View>
            </Card>
          ))}
        </View>
      )}

      {stop.length > 0 && (
        <View className="gap-1 rounded-card border border-stop p-3" accessibilityRole="alert">
          {stop.map((m) => (
            <Text key={m} className="text-stop">{m}</Text>
          ))}
        </View>
      )}
      <Button size="lg" disabled={items.length === 0} onPress={() => void start()}>
        <Icon as={Play} className="text-primary-foreground size-4" />
        <Text>Start routine</Text>
      </Button>
      <Button variant="ghost" onPress={() => setConfirm(true)}>
        <Text>Delete routine</Text>
      </Button>

      <DoseEditor item={edit === undefined ? undefined : items[edit]} name={edit === undefined ? undefined : getExercise(items[edit]?.exerciseId ?? "")?.name} onClose={() => setEdit(undefined)} onSave={(d) => { setItems(items.map((x, n) => (n === edit ? d : x))); setEdit(undefined); }} />

      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete routine?</DialogTitle>
            <DialogDescription>The routine goes. Sessions you already logged stay.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline"><Text>Keep</Text></Button>
            </DialogClose>
            <DialogClose asChild>
              <Button variant="destructive" onPress={() => void deleteRoutine(id).then(() => router.back())}><Text>Delete</Text></Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ScrollView>
  );
}
