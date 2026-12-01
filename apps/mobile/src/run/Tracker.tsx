import { GEO, trackStats, type TrackStats } from "@openphysio/core";
import * as Location from "expo-location";
import { useCallback, useEffect, useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { describeItem } from "../lib/plan";
import type { Planned } from "../lib/plandb";
import { fmtDur, fmtPace } from "../lib/run";
import { SessionCard } from "../plan/SessionCard";
import { activeRun, discardRun, finishRun, runPoints, startRun } from "./rundb";
import { RUN_TASK } from "./task";

type Run = NonNullable<Awaited<ReturnType<typeof activeRun>>>;
const POLL_MS = 2000;

const Big = ({ label, value }: { label: string; value: string }) => (
  <View className="mb-4 flex-1 items-center">
    <Text variant="metric">{value}</Text>
    <Text variant="muted">{label}</Text>
  </View>
);

const startUpdates = () =>
  Location.startLocationUpdatesAsync(RUN_TASK, {
    accuracy: Location.Accuracy.BestForNavigation,
    timeInterval: 2000,
    distanceInterval: 0,
    pausesUpdatesAutomatically: false,
    foregroundService: {
      notificationTitle: "OpenPhysio",
      notificationBody: "Tracking your run",
      killServiceOnDestroy: false,
    },
  });
const stopUpdates = async () => {
  if (await Location.hasStartedLocationUpdatesAsync(RUN_TASK))
    await Location.stopLocationUpdatesAsync(RUN_TASK);
};

/** GPS run: start, pause, resume, finish, with live time, distance and pace. Resumes an unfinished run on reopen. */
export function Tracker({
  planned,
  onDone,
  onManual,
}: {
  planned?: Planned;
  onDone: () => void;
  onManual: () => void;
}) {
  const [run, setRun] = useState<Run>();
  const [tracking, setTracking] = useState(false);
  const [stats, setStats] = useState<TrackStats>();
  const [err, setErr] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    void (async () => {
      setRun(await activeRun());
      setTracking(await Location.hasStartedLocationUpdatesAsync(RUN_TASK));
      setLoaded(true);
    })();
  }, []);

  const refresh = useCallback(async () => {
    if (run) setStats(trackStats(await runPoints(run.id)));
  }, [run]);
  useEffect(() => {
    void refresh();
    if (!run) return;
    const id = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(id);
  }, [run, refresh]);

  const begin = async (r: Run) => {
    try {
      await startUpdates();
      setTracking(true);
    } catch (e) {
      setErr(`Could not start tracking: ${(e as Error).message}`);
    }
    setRun(r);
  };
  const start = async () => {
    setErr("");
    const fg = await Location.requestForegroundPermissionsAsync();
    if (!fg.granted)
      return setErr(
        "Location permission was denied, so the run cannot be tracked. Allow it in Android settings, or log the run without GPS.",
      );
    // Background permission keeps tracking going with the screen off; the foreground-service notification covers the rest.
    await Location.requestBackgroundPermissionsAsync();
    await begin(await startRun(planned?.id));
  };
  const pause = async () => {
    await stopUpdates();
    setTracking(false);
  };
  const finish = async () => {
    if (!run) return;
    await stopUpdates();
    setTracking(false);
    if (!(await finishRun(run)))
      Alert.alert("Nothing recorded", "No distance was tracked, so this run was not saved.");
    onDone();
  };
  const discard = () =>
    Alert.alert("Discard this run?", "The tracked route is deleted and cannot be restored.", [
      { text: "Keep", style: "cancel" },
      {
        text: "Discard",
        style: "destructive",
        onPress: () =>
          void (async () => {
            await stopUpdates();
            if (run) await discardRun(run.id);
            onDone();
          })(),
      },
    ]);

  if (!loaded) return null;
  const target = planned?.items[0];
  return (
    <ScrollView className="bg-background" contentContainerClassName="gap-3 px-5 pb-8 pt-4">
      {planned && !run && <SessionCard s={planned} />}
      {!run && (
        <>
          <Text variant="title">Track with GPS</Text>
          <Text>
            OpenPhysio uses your location only while a run is being tracked, to measure distance and
            pace. Tracking continues with the screen off and shows a notification until you finish.
            The route stays on this phone.
          </Text>
          <Button size="xl" onPress={() => void start()}>
            <Text>Allow location and start</Text>
          </Button>
          <Button variant="quiet" size="xl" onPress={onManual}>
            <Text>Log without GPS</Text>
          </Button>
        </>
      )}
      {run && (
        <>
          {target && <Text variant="muted">Target: {describeItem(target)}</Text>}
          <View className="flex-row">
            <Big label="time" value={fmtDur(stats?.movingS ?? 0)} />
            <Big label="km" value={((stats?.distanceM ?? 0) / 1000).toFixed(2)} />
          </View>
          <View className="flex-row">
            <Big label="pace /km" value={fmtPace(stats?.currentPaceSPerKm ?? null)} />
            <Big label="avg /km" value={fmtPace(stats?.avgPaceSPerKm ?? null)} />
          </View>
          <Text variant="muted" className="text-center">
            {tracking ? "Tracking" : "Paused"} · gaps over {GEO.maxGapS} s are not timed
          </Text>
          {tracking ? (
            <Button variant="quiet" size="xl" onPress={() => void pause()}>
              <Text className="text-watch">Pause</Text>
            </Button>
          ) : (
            <Button size="xl" variant="quiet" onPress={() => void begin(run)}>
              <Text>Resume</Text>
            </Button>
          )}
          <Button size="xl" onPress={() => void finish()}>
            <Text>Finish and save</Text>
          </Button>
          <Button variant="ghost" size="xl" onPress={discard}>
            <Text className="text-stop">Discard run</Text>
          </Button>
        </>
      )}
      {err !== "" && <Text className="text-stop">{err}</Text>}
    </ScrollView>
  );
}
