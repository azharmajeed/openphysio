import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { TextLink } from "@/components/TextLink";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { decide, getScan } from "../../scan/api";
import { itemLabel, pendingIds, type Scan } from "../../scan/scan";
import { syncNow } from "../../sync";

export default function ReviewScan() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [scan, setScan] = useState<Scan>();
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getScan(id).then(setScan, (e: Error) => setErr(e.message));
  }, [id]);

  async function send(approve: string[], reject: string[]) {
    setBusy(true);
    setErr(undefined);
    try {
      setScan(await decide(id, approve, reject));
      await syncNow(); // approved rows are written server-side; pull them onto the phone
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed");
    }
    setBusy(false);
  }

  if (!scan) return err ? <Text className="bg-background p-5 text-stop">{err}</Text> : <ActivityIndicator className="mt-6" />;
  const { items, unreadable, dropped } = scan.extracted;
  const pending = pendingIds(scan);

  return (
    <ScrollView className="bg-background" contentContainerClassName="gap-3 px-5 pb-8 pt-4">
      {items.length === 0 && (
        <Text>
          {unreadable ? "Could not read this." : "Nothing found in this scan."} Enter it manually:
        </Text>
      )}
      {items.length === 0 && <TextLink href="/(tabs)/profile">Add an injury in your profile</TextLink>}
      {items.length === 0 && <TextLink href="/log">Log a session</TextLink>}
      {items.length > 0 && (
        <Text variant="muted">
          Review each item. Fields can&apos;t be edited yet; reject an item that is wrong and add it by hand.
        </Text>
      )}
      {dropped > 0 && <Text variant="muted">{dropped} unclear item(s) were skipped.</Text>}
      <View>
        {items.map((i) => {
          const { title, lines } = itemLabel(i);
          return (
            <View key={i.itemId} className="gap-1 border-t border-border py-3">
              <Text className="font-body-bold">{title}</Text>
              {lines.map((l, n) => (
                <Text key={n}>{l}</Text>
              ))}
              {i.decision ? (
                <Text className="mt-1 font-body-medium">{i.decision === "approved" ? "Approved" : "Rejected"}</Text>
              ) : (
                <View className="mt-2 flex-row gap-2">
                  <Button className="flex-1" onPress={() => void send([i.itemId], [])} disabled={busy}>
                    <Text>Approve</Text>
                  </Button>
                  <Button className="flex-1" variant="quiet" onPress={() => void send([], [i.itemId])} disabled={busy}>
                    <Text className="text-stop">Reject</Text>
                  </Button>
                </View>
              )}
            </View>
          );
        })}
      </View>
      {pending.length > 1 && (
        <View className="flex-row gap-2">
          <Button className="flex-1" onPress={() => void send(pending, [])} disabled={busy}>
            <Text>Approve all</Text>
          </Button>
          <Button className="flex-1" variant="quiet" onPress={() => void send([], pending)} disabled={busy}>
            <Text className="text-stop">Reject all</Text>
          </Button>
        </View>
      )}
      {items.length > 0 && <TextLink href="/log">Something missing? Enter it manually</TextLink>}
      {err ? <Text className="text-stop">{err}</Text> : null}
    </ScrollView>
  );
}
