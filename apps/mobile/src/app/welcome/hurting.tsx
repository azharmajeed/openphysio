import { BODY_AREAS, SIDES, type BodyArea, type Side } from "@openphysio/core";
import { allRecords } from "@openphysio/knowledge";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Choice } from "@/components/Choice";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { humanizeId } from "../../profile/model";
import { saveHurting } from "./db";

const AREAS = BODY_AREAS.map((a) => ({ id: a, label: humanizeId(a) }));
const SIDE_OPTIONS = SIDES.map((s) => ({ id: s, label: humanizeId(s) }));
const SCORES = Array.from({ length: 11 }, (_, n) => ({ id: n, label: String(n) }));
/** K27 screening records; shown as information only, no answers taken. */
const REDFLAGS = allRecords.screeningItems.filter((s) => s.kind === "red-flag");

/** Free route, one optional step: tap an area if something hurts, or skip. Then Learn. */
export default function Hurting() {
  const router = useRouter();
  const [area, setArea] = useState<BodyArea | null>(null);
  const [side, setSide] = useState<Side | null>(null);
  const [pain, setPain] = useState<number | null>(null);
  const go = () => router.replace("/(tabs)/learn");
  return (
    <ScrollView className="bg-background" contentContainerClassName="gap-3 px-5 pb-8 pt-16">
      <Text variant="screen-title" className="pr-14">Anything hurting?</Text>
      <Text variant="muted" className="pr-14">Optional. It lets exercises that load a sore area carry a caution.</Text>
      <Text className="font-body-bold">Where</Text>
      <Choice options={AREAS} value={area} onChange={setArea} label="Body area" />
      {area && (
        <>
          <Text className="font-body-bold">Which side</Text>
          <Choice options={SIDE_OPTIONS} value={side} onChange={setSide} label="Side" />
          <Text className="font-body-bold">How bad now (0 none, 10 worst)</Text>
          <Choice options={SCORES} value={pain} onChange={setPain} label="Pain now" />
        </>
      )}
      <View className="gap-2 pt-1">
        {area && (
          <Button size="xl" onPress={() => void saveHurting(area, side, pain).then(go)}>
            <Text>Save and continue</Text>
          </Button>
        )}
        <Button size="xl" variant={area ? "quiet" : "default"} onPress={go}>
          <Text>{area ? "Skip" : "Nothing, skip"}</Text>
        </Button>
      </View>
      <Card className="mt-3 gap-2 px-4 py-4">
        <Text className="font-body-bold">Stop and see a professional if any of these is true</Text>
        {REDFLAGS.map((r) => (
          <Text key={r.id} variant="muted">{`• ${r.question}`}</Text>
        ))}
      </Card>
    </ScrollView>
  );
}
