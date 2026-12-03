// Inclinometer (A12, TP-005 7.2): the phone held on the segment the test record names, tilt of the record's phone axis
// from vertical (expo-sensors accelerometer, the gravity vector), and a reading once the phone has been steady for
// the hold. Steady means every sample of the hold lies within the method's error band. No assessment flow (A14).
import { Accelerometer } from "expo-sensors";
import { useEffect, useRef, useState } from "react";
import { AppState, View } from "react-native";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { angleText } from "../camera/logic";
import { placementText, steadyHold, tiltFromVertical, type Axis, type InclinometerReading, type Sample } from "./logic";

export type InclinometerProps = {
  /** From the test record's inclinometer method: { segment, axis }. */
  segment: string;
  axis: Axis;
  /** How long the end position is held, from the test record. */
  holdSeconds: number;
  /** The inclinometer method's MeasurementMethod.errorBand (degrees): the display band and the steadiness tolerance. */
  errorBand: number;
  onReading?: (reading: InclinometerReading) => void;
};

type State = "checking" | "unavailable" | "measuring" | "done";

export function Inclinometer({ segment, axis, holdSeconds, errorBand, onReading }: InclinometerProps) {
  const [state, setState] = useState<State>("checking");
  const [angle, setAngle] = useState<number | null>(null);
  const [reading, setReading] = useState<InclinometerReading>();
  const [foreground, setForeground] = useState(AppState.currentState === "active");
  const samples = useRef<Sample[]>([]);
  const report = useRef(onReading);
  report.current = onReading;

  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => setForeground(s === "active"));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    let live = true;
    Accelerometer.isAvailableAsync()
      .then((ok) => live && setState(ok ? "measuring" : "unavailable"))
      .catch(() => live && setState("unavailable"));
    return () => {
      live = false;
    };
  }, []);

  // Listens only while measuring in the foreground; a background pause starts the hold again.
  useEffect(() => {
    if (state !== "measuring" || !foreground) return;
    samples.current = [];
    let held: InclinometerReading | null = null;
    const sub = Accelerometer.addListener((g) => {
      if (held) return; // events already queued before the unsubscribe
      const tilt = tiltFromVertical(g, axis);
      if (tilt === null) return;
      setAngle(tilt);
      samples.current.push({ t: Date.now(), angle: tilt });
      held = steadyHold(samples.current, holdSeconds, errorBand);
      if (!held) return;
      setReading(held);
      setState("done");
      report.current?.(held);
    });
    return () => sub.remove();
  }, [state, foreground, axis, holdSeconds, errorBand]);

  if (state === "unavailable")
    return <Text>This phone has no motion sensor, so the angle can't be measured this way.</Text>;

  return (
    <View className="gap-3">
      <Text variant="body">{placementText(segment, axis)}</Text>
      {state === "done" && reading ? (
        <>
          <Text variant="title" className="text-watch">
            {angleText(reading.angle, errorBand)}
          </Text>
          <Button
            variant="outline"
            onPress={() => {
              setReading(undefined);
              setAngle(null);
              setState("measuring");
            }}
          >
            <Text>Measure again</Text>
          </Button>
        </>
      ) : (
        <>
          <Text variant="muted">Move into position, then keep still for {holdSeconds} seconds.</Text>
          {angle !== null ? <Text className="text-watch">{angleText(angle, errorBand)}</Text> : null}
        </>
      )}
    </View>
  );
}
