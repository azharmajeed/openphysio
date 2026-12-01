import { useCallback, useEffect, useState } from "react";
import { FlatList, View } from "react-native";
import { TextLink } from "@/components/TextLink";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { loadConfig } from "../sync";
import { addChannel, ERROR_TEXT, listChannels, removeChannel, type Channel } from "./feed";

export default function ChannelsScreen() {
  const [rows, setRows] = useState<Channel[]>([]);
  const [msg, setMsg] = useState<string>();
  const [id, setId] = useState("");
  const [name, setName] = useState("");

  const load = useCallback(async () => {
    const r = await listChannels(await loadConfig());
    if ("channels" in r) {
      setRows(r.channels);
      setMsg(undefined);
    } else setMsg(ERROR_TEXT[r.error]);
  }, []);
  useEffect(() => void load(), [load]);

  /** Runs a change, then reloads the list; returns the error message if any. */
  const run = async (change: (cfg: Awaited<ReturnType<typeof loadConfig>>) => Promise<string | undefined>) => {
    const err = await change(await loadConfig());
    setMsg(err);
    if (!err) await load();
    return err;
  };

  return (
    <View className="flex-1 gap-3 bg-background px-5 pt-4">
      {msg && (
        <View>
          <Text className="text-stop">{msg}</Text>
          <TextLink href="/settings">Settings</TextLink>
        </View>
      )}
      <FlatList
        data={rows}
        keyExtractor={(c) => c.channelId}
        renderItem={({ item }) => (
          <View className="min-h-12 flex-row items-center gap-2 border-t border-border">
            <Text className="flex-1">{item.name}</Text>
            <Button variant="ghost" size="sm" onPress={() => void run((cfg) => removeChannel(cfg, item.channelId))}>
              <Text className="text-stop">Remove</Text>
            </Button>
          </View>
        )}
      />
      <Text variant="title">Follow a channel</Text>
      <Input placeholder="Channel id (starts with UC)" autoCapitalize="none" autoCorrect={false} value={id} onChangeText={setId} />
      <Input placeholder="Name" value={name} onChangeText={setName} />
      <Button
        size="xl"
        className="mb-4"
        disabled={!id.trim() || !name.trim()}
        onPress={() =>
          void run((cfg) => addChannel(cfg, id, name)).then((err) => {
            if (!err) {
              setId("");
              setName("");
            }
          })
        }
      >
        <Text>Add</Text>
      </Button>
    </View>
  );
}
