import { name as coreName } from "@openphysio/core";
import * as SecureStore from "expo-secure-store";
import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { Choice } from "@/components/Choice";
import { TextLink } from "@/components/TextLink";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { db } from "../db";
import { chooseTheme, loadTheme, type ThemeChoice } from "../lib/theme";
import { lastResult, SERVER_KEYS, syncNow, type SyncResult } from "../sync";

const THEME_OPTIONS = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "system", label: "System" },
] as const;

const Label = ({ children }: { children: string }) => <Text className="font-body-medium">{children}</Text>;

export default function Settings() {
  const [url, setUrl] = useState("");
  const [token, setToken] = useState("");
  const [saved, setSaved] = useState(false);
  const [last, setLast] = useState<SyncResult>();
  const [busy, setBusy] = useState(false);
  const [theme, setTheme] = useState<ThemeChoice>("system");

  useEffect(() => {
    void (async () => {
      setUrl((await SecureStore.getItemAsync(SERVER_KEYS.url)) ?? "");
      setToken((await SecureStore.getItemAsync(SERVER_KEYS.token)) ?? "");
      setLast(await lastResult(db));
      setTheme(await loadTheme());
    })();
  }, []);

  async function save() {
    await SecureStore.setItemAsync(SERVER_KEYS.url, url);
    await SecureStore.setItemAsync(SERVER_KEYS.token, token);
    setSaved(true);
  }

  async function sync() {
    setBusy(true);
    await save();
    setLast(await syncNow());
    setBusy(false);
  }

  return (
    <ScrollView className="bg-background" contentContainerClassName="gap-3 px-5 pb-8 pt-4">
      <Text variant="title">Appearance</Text>
      <Choice
        options={[...THEME_OPTIONS]}
        value={theme}
        label="Theme"
        onChange={(t) => {
          setTheme(t);
          void chooseTheme(t);
        }}
      />

      <View className="mt-4">
        <TextLink href="/health">Import band data</TextLink>
        <TextLink href="/scan">Import scan</TextLink>
        <TextLink href="/settings/videos">Flagged and hidden videos</TextLink>
        {__DEV__ && <TextLink href="/gallery">Component gallery (dev)</TextLink>}
      </View>

      <Text variant="title" className="mt-4">Server</Text>
      <Label>Server URL</Label>
      <Input value={url} onChangeText={setUrl} autoCapitalize="none" keyboardType="url" />
      <Label>Token</Label>
      <Input value={token} onChangeText={setToken} autoCapitalize="none" secureTextEntry />
      <Button variant="quiet" size="lg" onPress={save}>
        <Text>Save</Text>
      </Button>
      {saved && <Text variant="muted">Saved</Text>}
      <Button size="lg" onPress={sync} disabled={busy || !url || !token}>
        <Text>{busy ? "Syncing..." : "Sync now"}</Text>
      </Button>
      {!last ? (
        <Text variant="muted">Not synced yet.</Text>
      ) : last.ok ? (
        <Text variant="muted">Last sync {new Date(last.at).toLocaleString()}: sent {last.sent}, received {last.received} rows.</Text>
      ) : (
        <Text className="text-stop">Sync failed ({new Date(last.at).toLocaleString()}): {last.error}</Text>
      )}
      <Text variant="caption" className="mt-4 text-muted-foreground">core: {coreName}</Text>
    </ScrollView>
  );
}
