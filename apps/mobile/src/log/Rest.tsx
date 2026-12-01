import * as Notifications from "expo-notifications";
import { useEffect, useRef, useState } from "react";
import { Vibration, View } from "react-native";
import { Ring } from "@/components/Ring";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { REST } from "../lib/log";

/** Rest countdown. Foreground: vibrates at zero. Background: a scheduled notification fires. */
export function RestTimer({ endsAt, onChange }: { endsAt: number; onChange: (t: number | null) => void }) {
  const [now, setNow] = useState(Date.now());
  const fired = useRef(false);
  const left = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const [total, setTotal] = useState(left);
  useEffect(() => setTotal((t) => Math.max(t, left)), [left]);

  useEffect(() => {
    fired.current = false;
    setNow(Date.now());
    let id: string | undefined;
    let cancelled = false;
    Notifications.scheduleNotificationAsync({
      content: { title: "Rest over", body: "Ready for the next set" },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(1, Math.ceil((endsAt - Date.now()) / 1000)),
      },
    })
      .then((x) => {
        if (cancelled) void Notifications.cancelScheduledNotificationAsync(x);
        else id = x;
      })
      .catch(() => {}); // permission denied: vibration still works in the app
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => {
      cancelled = true;
      clearInterval(t);
      if (id) void Notifications.cancelScheduledNotificationAsync(id);
    };
  }, [endsAt]);

  useEffect(() => {
    if (left === 0 && !fired.current) {
      fired.current = true;
      Vibration.vibrate([0, 400, 200, 400]);
    }
  }, [left]);

  const mmss = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  return (
    <View className="items-center gap-5 py-4">
      <Ring size={176} value={total ? left / total : 0} label={left === 0 ? "Go" : mmss} />
      <Text variant="muted">{left === 0 ? "Rest over" : "Rest"}</Text>
      <View className="w-full flex-row gap-3">
        <Button className="flex-1" size="xl" variant="quiet" onPress={() => onChange(endsAt + REST.adjustS * 1000)}>
          <Text>+{REST.adjustS} s</Text>
        </Button>
        <Button className="flex-1" size="xl" onPress={() => onChange(null)}>
          <Text>{left === 0 ? "Next set" : "Skip"}</Text>
        </Button>
      </View>
    </View>
  );
}
