import { playRules } from "@openphysio/catalog";
import type { AdaptResult } from "@openphysio/core";
import { useFocusEffect, useRouter } from "expo-router";
import { CalendarDays, ChevronRight, Dumbbell, Play } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { Ring } from "../../components/Ring";
import { StatTile } from "../../components/StatTile";
import { WeekStrip } from "../../components/WeekStrip";
import { BandCard } from "../../health/BandCard";
import { proposeNextWeek, reviewDue } from "../../lib/adaptdb";
import { plural, ymd } from "../../lib/plan";
import { allPlanned, type Planned } from "../../lib/plandb";
import { usePlay } from "../../play/usePlay";
import { PausedBanner, usePlanPaused } from "../../onboarding/PausedBanner";
import { todaySummary } from "../../today/todaySummary";

export default function Today() {
  const router = useRouter();
  const play = usePlay();
  const [all, setAll] = useState<Planned[] | null>(null);
  const [review, setReview] = useState(false);
  const paused = usePlanPaused(); // an open safety stop: planned sessions are not offered; logging still works
  useFocusEffect(
    useCallback(() => {
      void allPlanned().then(setAll);
      void proposeNextWeek()
        .then((r: AdaptResult) => setReview(reviewDue(r, ymd(new Date()))))
        .catch(() => setReview(false)); // planning paused: no weekly review offer
    }, []),
  );
  if (!all || !play) return null;
  const todayStr = ymd(new Date());
  const today = all.filter((s) => s.date === todayStr);
  const sum = todaySummary(play, all, todayStr, playRules);

  return (
    <ScrollView className="bg-background" contentContainerClassName="gap-3 p-4">
      <Text variant="muted">{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</Text>

      <PausedBanner />
      {review && (
        <Pressable onPress={() => router.push("/checkin")}>
          <Card className="flex-row items-center gap-3 px-4 py-2">
            <Text className="flex-1 text-sm font-semibold">Review next week</Text>
            <Icon as={ChevronRight} className="text-muted-foreground size-5" />
          </Card>
        </Pressable>
      )}

      <Card className="items-center gap-2 py-4">
        <Ring size={132} {...sum.ring} />
        <Text variant="muted" className="text-xs">Sessions this week</Text>
      </Card>

      <View className="flex-row gap-3">
        <StatTile className="flex-1" value={String(sum.streak)} label="week streak" />
        <Pressable className="flex-1" onPress={() => router.push("/today-points")} accessibilityRole="button" accessibilityHint="Shows what earned today's points">
          <StatTile value={String(sum.points)} label="points this week" />
        </Pressable>
      </View>

      {sum.weekSessions.length > 0 && (
        <Card className="px-3 py-2">
          <WeekStrip start={play.thisWeek.weekStart} today={todayStr} sessions={sum.weekSessions} onDayPress={() => router.push("/plan")} />
        </Card>
      )}

      {today.map((s) => (
        <Card key={s.id} className="flex-row items-center gap-3 px-4 py-3">
          <View className="flex-1 gap-1">
            <Badge variant={s.status === "done" ? "secondary" : "outline"} className="self-start">
              <Text>{s.status === "done" ? "Done" : s.type.replace(/_/g, " ")}</Text>
            </Badge>
            <Text className="font-semibold" numberOfLines={1}>{s.title}</Text>
            <Text variant="muted" className="text-xs">{plural(s.items.length, "exercise")}</Text>
          </View>
          {s.status === "planned" && paused && (
            <Badge variant="outline">
              <Text>Paused</Text>
            </Badge>
          )}
          {s.status === "planned" && !paused && (
            <Button size="sm" onPress={() => router.push(`/session/${s.id}`)}>
              <Icon as={Play} className="text-primary-foreground size-4" />
              <Text>Start</Text>
            </Button>
          )}
        </Card>
      ))}

      {today.length === 0 && (
        <Card className="items-start gap-2 px-4 py-4">
          <Text className="font-semibold">{all.length === 0 ? "No plan yet" : "Rest day"}</Text>
          <Text variant="muted">
            {all.length === 0 ? "Your 4-week plan uses your goals, equipment, injuries and history." : "Nothing planned today. Recovery is part of the plan."}
          </Text>
          <Button variant="outline" size="sm" onPress={() => router.push("/plan")}>
            <Icon as={CalendarDays} className="text-foreground size-4" />
            <Text>{all.length === 0 ? "Generate plan" : "See the plan"}</Text>
          </Button>
        </Card>
      )}

      <Button variant="quiet" size="lg" onPress={() => router.push("/log")}>
        <Icon as={Dumbbell} className="text-foreground size-4" />
        <Text>Quick log</Text>
      </Button>

      <BandCard />
    </ScrollView>
  );
}
