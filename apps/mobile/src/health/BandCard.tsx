import { healthDaily } from "@openphysio/core";
import { localDate } from "@openphysio/integrations";
import { and, eq, isNull } from "drizzle-orm";
import { Link, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { db } from "../db";
import { importBandData } from "./sync";

type Day = typeof healthDaily.$inferSelect;

/** Today's band numbers. Imports on focus (app open / tab return) when permission is already granted. */
export function BandCard() {
  const [day, setDay] = useState<Day | null>(null);

  useFocusEffect(
    useCallback(() => {
      void (async () => {
        try {
          await importBandData();
        } catch {
          // Health Connect missing or failing must not break Today; the card falls back to stored data.
        }
        const [row] = await db
          .select()
          .from(healthDaily)
          .where(
            and(
              eq(healthDaily.date, localDate(Date.now())),
              eq(healthDaily.source, "band"),
              isNull(healthDaily.deletedAt),
            ),
          )
          .limit(1);
        setDay(row ?? null);
      })();
    }, []),
  );

  const sleep =
    day?.sleepMin != null ? `${Math.floor(day.sleepMin / 60)}h ${day.sleepMin % 60}m` : "-";
  return (
    <Card className="gap-1 px-4 py-4">
      <Text className="font-semibold">Band today</Text>
      {day ? (
        <>
          <Text variant="muted">Steps: {day.steps ?? "-"}</Text>
          <Text variant="muted">Resting HR: {day.restingHr != null ? `${day.restingHr} bpm` : "-"}</Text>
          <Text variant="muted">Last night&apos;s sleep: {sleep}</Text>
        </>
      ) : (
        <Text variant="muted">No band data yet</Text>
      )}
      <Link href="/health" asChild>
        <Button variant="outline" size="sm" className="mt-2 self-start">
          <Text>{day ? "Import band data" : "Connect band data"}</Text>
        </Button>
      </Link>
    </Card>
  );
}
