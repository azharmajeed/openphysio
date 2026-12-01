import { projectRoute, trackStats, workout } from "@openphysio/core";
import { colors } from "@openphysio/ui-tokens";
import { eq } from "drizzle-orm";
import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import Svg, { Polyline } from "react-native-svg";
import { useUniwind } from "uniwind";
import { Text } from "@/components/ui/text";
import { db } from "../db";
import { fmtDistance, fmtDur, fmtPace } from "../lib/run";
import { ExportActions } from "../export/ExportActions";
import { runPoints } from "./rundb";

const SIZE = 300;

/** Finished run: summary, route as an SVG polyline (no map tiles) and splits per km. */
export function RunDetail({ id }: { id: string }) {
  const { theme } = useUniwind();
  const [data, setData] = useState<{
    w: typeof workout.$inferSelect;
    route: string;
    splits: ReturnType<typeof trackStats>["splits"];
  } | null>();
  useEffect(() => {
    void (async () => {
      const [w] = await db.select().from(workout).where(eq(workout.id, id));
      if (!w) return setData(null);
      const pts = await runPoints(id);
      setData({ w, route: projectRoute(pts, SIZE, SIZE), splits: trackStats(pts).splits });
    })();
  }, [id]);

  if (data === undefined) return null;
  if (data === null) return <Text className="bg-background p-5">This run no longer exists.</Text>;
  const { w, route, splits } = data;
  const pace = w.distanceM && w.durationS ? (w.durationS / w.distanceM) * 1000 : null;
  return (
    <ScrollView className="bg-background" contentContainerClassName="px-5 pb-8 pt-4">
      <Text variant="title">{new Date(w.startedAt).toLocaleString()}</Text>
      <Text className="mb-3">
        {fmtDistance("run", w.distanceM ?? 0)} · {fmtDur(w.durationS ?? 0)} · {fmtPace(pace)} /km
        {w.avgHr ? ` · ${w.avgHr} bpm` : ""}
      </Text>
      {route !== "" && (
        <View className="mb-4 items-center overflow-hidden rounded-media bg-card">
          <Svg width={SIZE} height={SIZE}>
            <Polyline
              points={route}
              fill="none"
              stroke={colors[theme === "dark" ? "dark" : "light"].primary}
              strokeWidth={3}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </Svg>
        </View>
      )}
      {splits.length > 0 && <Text variant="title" className="mb-1">Splits</Text>}
      {splits.map((s) => (
        <View key={s.index} className="min-h-11 flex-row items-center justify-between border-t border-border">
          <Text>{s.distanceM >= 999 ? `km ${s.index}` : `last ${(s.distanceM / 1000).toFixed(2)} km`}</Text>
          <Text>{fmtPace(s.paceSPerKm)} /km</Text>
        </View>
      ))}
      {w.notes ? <Text className="mt-3 italic">{w.notes}</Text> : null}
      <ExportActions w={w} />
    </ScrollView>
  );
}
