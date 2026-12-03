// A12 dev screen (not in the tab bar): CameraTest and Inclinometer on a real test record, for the device check.
// Open with openphysio://dev/measure or from the pose dev screen. Debug builds, or builds with EXPO_PUBLIC_POSE_SPIKE=1.
import type { CameraSpec, PoseSide } from "@openphysio/core";
import { allRecords } from "@openphysio/knowledge";
import { Redirect, Stack } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { CameraTest } from "@/assessment/camera/CameraTest";
import { Inclinometer } from "@/assessment/inclinometer/Inclinometer";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";

const TEST_ID = "test-ankle-dorsiflexion-wall";
const test = allRecords.assessmentTests.find((t) => t.id === TEST_ID)!;
const band = (id: string) => allRecords.measurementMethods.find((m) => m.id === id)?.errorBand;
const cameraUse = test.methods.find((m) => m.camera)!;
const camera = cameraUse.camera!;
const spec: CameraSpec = { ...camera, ...camera.measures[0]! };
const inclinometerUse = test.methods.find((m) => m.inclinometer)!;

export default function MeasureDevScreen() {
  if (!__DEV__ && process.env.EXPO_PUBLIC_POSE_SPIKE !== "1") return <Redirect href="/" />;
  return <MeasureDev />;
}

function MeasureDev() {
  const [mode, setMode] = useState<"camera" | "inclinometer">("camera");
  const [side, setSide] = useState<PoseSide>("left");
  const [skeleton, setSkeleton] = useState(true);
  const [facing, setFacing] = useState<"front" | "back">("back");
  const [last, setLast] = useState("");

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: `${test.name} (dev)` }} />
      <View className="flex-row flex-wrap gap-2 p-3">
        <Button size="sm" variant="outline" onPress={() => setMode(mode === "camera" ? "inclinometer" : "camera")}>
          <Text>Method: {mode}</Text>
        </Button>
        <Button size="sm" variant="outline" onPress={() => setSide(side === "left" ? "right" : "left")}>
          <Text>Side: {side}</Text>
        </Button>
        {mode === "camera" ? (
          <>
            <Button size="sm" variant="outline" onPress={() => setSkeleton(!skeleton)}>
              <Text>Skeleton: {skeleton ? "on" : "off"}</Text>
            </Button>
            <Button size="sm" variant="outline" onPress={() => setFacing(facing === "back" ? "front" : "back")}>
              <Text>Camera: {facing}</Text>
            </Button>
          </>
        ) : null}
      </View>
      {last ? <Text className="px-3" variant="muted">{last}</Text> : null}
      {mode === "camera" ? (
        <CameraTest
          // Remount on a new side or camera so the take starts again.
          key={`${side}-${facing}`}
          spec={spec}
          side={side}
          errorBand={band(cameraUse.methodId)!}
          showSkeleton={skeleton}
          facing={facing}
          onReading={(r) => setLast(r ? `Camera: ${JSON.stringify(r)}` : "Camera: no reading")}
        />
      ) : (
        <ScrollView contentContainerClassName="p-3">
          <Inclinometer
            segment={inclinometerUse.inclinometer!.segment}
            axis={inclinometerUse.inclinometer!.axis}
            // The inclinometer record has no hold of its own; the camera method's hold is used here.
            holdSeconds={camera.minHoldSeconds}
            errorBand={band(inclinometerUse.methodId)!}
            onReading={(r) => setLast(`Inclinometer: ${JSON.stringify(r)}`)}
          />
        </ScrollView>
      )}
    </View>
  );
}
