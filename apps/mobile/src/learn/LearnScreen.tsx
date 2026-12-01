import Storage from "expo-sqlite/kv-store";
import { useCallback, useEffect, useState } from "react";
import { FlatList, Image, Modal, Pressable, RefreshControl, View } from "react-native";
import { WebView } from "react-native-webview";
import { TextLink } from "@/components/TextLink";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { loadConfig } from "../sync";
import { embedUrl, ERROR_TEXT, fetchFeed, formatDate, loadCachedFeed, saveFeed, type FeedItem, type LearnError } from "./feed";

export default function LearnScreen() {
  const [items, setItems] = useState<FeedItem[]>([]);
  const [error, setError] = useState<LearnError>();
  const [failed, setFailed] = useState(0);
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState<FeedItem>();

  const refresh = useCallback(async () => {
    setBusy(true);
    const r = await fetchFeed(await loadConfig());
    if (r.ok) {
      setItems(r.items);
      setError(undefined);
      setFailed(r.failed);
      if (r.items.length) await saveFeed(Storage, r.items);
    } else setError(r.error);
    setBusy(false);
  }, []);

  useEffect(() => {
    void loadCachedFeed(Storage).then(setItems);
    void refresh();
  }, [refresh]);

  const settings = error === "notConfigured" || error === "badToken";
  return (
    <View className="flex-1 bg-background px-5 pt-2">
      <TextLink href="/channels">Channels</TextLink>
      {error && (
        <View className="mb-2">
          <Text className="text-stop">
            {ERROR_TEXT[error]}
            {error === "offline" && items.length ? " Showing saved videos." : ""}
          </Text>
          {settings && <TextLink href="/settings">Open Settings</TextLink>}
        </View>
      )}
      {failed > 0 && !error && <Text className="mb-2 text-watch">{failed} channel(s) could not be loaded.</Text>}
      <FlatList
        data={items}
        keyExtractor={(i) => i.videoId}
        refreshControl={<RefreshControl refreshing={busy} onRefresh={() => void refresh()} />}
        ListEmptyComponent={<Text variant="muted">{busy || error ? "" : "No videos yet. Pull down to refresh, or follow channels."}</Text>}
        renderItem={({ item }) => (
          <Pressable onPress={() => setPlaying(item)} accessibilityRole="button" className="flex-row gap-3 border-t border-border py-3">
            {/* Thumbnails sit on the light media panel in both themes */}
            <Image source={{ uri: item.thumbnailUrl }} className="h-[72px] w-32 rounded-chip bg-white" />
            <View className="flex-1">
              <Text className="font-body-medium" numberOfLines={3}>
                {item.title}
              </Text>
              <Text variant="muted" className="mt-0.5">
                {item.channel} · {formatDate(item.published)}
              </Text>
            </View>
          </Pressable>
        )}
      />
      <Modal visible={!!playing} animationType="slide" onRequestClose={() => setPlaying(undefined)}>
        <View className="flex-1 bg-background pt-10">
          <Button variant="ghost" className="self-start" onPress={() => setPlaying(undefined)}>
            <Text>Close</Text>
          </Button>
          {playing && <WebView source={{ uri: embedUrl(playing.videoId) }} allowsFullscreenVideo style={{ flex: 1 }} />}
        </View>
      </Modal>
    </View>
  );
}
