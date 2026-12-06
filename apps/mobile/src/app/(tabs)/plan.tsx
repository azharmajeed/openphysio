import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { CalendarDays, ChevronDown, ChevronUp, RefreshCw, TriangleAlert } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { IconButton } from "../../components/IconButton";
import { calendar, planColors, ymd } from "../../lib/plan";
import { allPlanned, generatePlan, savedWarnings, type Planned } from "../../lib/plandb";
import { ShortCheckNeededError } from "../../lib/planlock";
import { screenedNow } from "../../lib/planlockdb";
import { PlanWeek } from "../../plan/PlanWeek";
import { changesLabel, dayHeading } from "../../plan/planView";
import { SessionCard } from "../../plan/SessionCard";
import { PausedBanner, usePlanPaused } from "../../onboarding/PausedBanner";
import { AssessmentOffer } from "../welcome/AssessmentOffer";

export default function Plan() {
  const router = useRouter();
  const [all, setAll] = useState<Planned[] | null>(null);
  const [warnings, setWarnings] = useState(savedWarnings());
  const [showWarnings, setShowWarnings] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const paused = usePlanPaused();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [screened, setScreened] = useState(true);
  const { make } = useLocalSearchParams<{ make?: string }>();
  const load = useCallback(() => Promise.all([allPlanned().then(setAll), screenedNow().then(setScreened)]), []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const generate = async () => {
    setBusy(true);
    setMsg("");
    try {
      const r = await generatePlan();
      setWarnings(r.warnings);
      if (r.count === 0) setMsg("Nothing could be planned. Check your goals, equipment and injuries in Profile.");
      await load();
    } catch (e) {
      if (e instanceof ShortCheckNeededError) router.push("/onboarding/shortcheck?then=plan"); // once, before the first plan (D-27)
      else setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  // back from the short check: make the plan it was opened for
  useEffect(() => {
    if (make !== "1") return;
    router.setParams({ make: undefined });
    void generate();
  }, [make]); // once per arrival from the short check

  if (!all) return null;
  const weeks = calendar(all);
  const colorOf = planColors(all);
  const today = ymd(new Date());
  const selected = sel ?? today;
  // weeks already over are history (Log has it); the plan screen looks forward
  const day = weeks.flat().find((d) => d.date === selected);

  return (
    <ScrollView className="bg-background" contentContainerClassName="gap-3 p-4">
      <PausedBanner />
      {all.length > 0 && (
        <View className="flex-row items-center justify-between">
          <Text variant="muted">{busy ? "Planning..." : "Your 4-week plan"}</Text>
          <IconButton icon={RefreshCw} label="Regenerate plan" disabled={busy} onPress={() => setConfirm(true)} />
        </View>
      )}
      {msg !== "" && <Text className="text-stop">{msg}</Text>}
      {all.length > 0 && !screened && !paused && (
        <Card className="items-start gap-2 px-4 py-4">
          <Text className="font-body-bold">Made without the full health check</Text>
          <Text variant="muted">The full check is a few more safety questions, one at a time. It can change what the app plans for you.</Text>
          <Button size="sm" variant="outline" onPress={() => router.push("/onboarding/screening")}>
            <Text>Do the health check</Text>
          </Button>
        </Card>
      )}

      {warnings.length > 0 && (
        <Card className="gap-0 py-0">
          <Pressable
            onPress={() => setShowWarnings(!showWarnings)}
            accessibilityRole="button"
            accessibilityState={{ expanded: showWarnings }}
            className="flex-row items-center gap-3 px-4 py-3"
          >
            <Icon as={TriangleAlert} className="text-watch size-5" />
            <Text className="flex-1 text-sm font-semibold">{changesLabel(warnings.length)}</Text>
            <Icon as={showWarnings ? ChevronUp : ChevronDown} className="text-muted-foreground size-5" />
          </Pressable>
          {showWarnings && (
            <View className="border-border gap-1.5 border-t px-4 py-3">
              <Text variant="muted" className="text-xs font-semibold uppercase">Not everything fit</Text>
              {warnings.map((w, i) => (
                <Text key={i} className="text-sm">- {w.reason}</Text>
              ))}
            </View>
          )}
        </Card>
      )}

      {weeks.map((w, wi) =>
        w.at(-1)!.date < today ? null : (
          <View key={wi} className="gap-2">
            <Card className="gap-1 px-3 py-3">
              <Text variant="muted" className="px-1 text-xs font-semibold uppercase">Week {wi + 1}</Text>
              <PlanWeek
                start={w[0]!.date}
                today={today}
                selected={day ? selected : null}
                sessions={all.map((s) => ({ date: s.date, type: s.type, status: s.status }))}
                colorOf={colorOf}
                onSelect={setSel}
              />
            </Card>
            {day && w.some((d) => d.date === day.date) && (
              <View className="gap-2">
                <Text className="font-semibold">{dayHeading(day.date)}</Text>
                {day.sessions.length === 0 && <Text variant="muted">Rest day.</Text>}
                {day.sessions.map((s) => (
                  <SessionCard key={s.id} s={s} color={colorOf(s.type)} collapsible onStart={paused ? undefined : () => router.push(`/session/${s.id}`)} />
                ))}
              </View>
            )}
          </View>
        ),
      )}

      {all.length === 0 && (
        <Card className="items-start gap-2 px-4 py-4">
          <Text className="font-semibold">No plan yet</Text>
          <Text variant="muted">It uses your goals, equipment, injuries and logged history.</Text>
          <Button size="sm" disabled={busy} onPress={() => void generate()}>
            <Icon as={CalendarDays} className="text-primary-foreground size-4" />
            <Text>{busy ? "Planning..." : "Generate 4-week plan"}</Text>
          </Button>
        </Card>
      )}

      <AssessmentOffer />

      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Regenerate plan?</DialogTitle>
            <DialogDescription>Planned sessions from today are replaced. Completed sessions stay.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline"><Text>Keep plan</Text></Button>
            </DialogClose>
            <DialogClose asChild>
              <Button variant="destructive" onPress={() => void generate()}><Text>Regenerate</Text></Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ScrollView>
  );
}
