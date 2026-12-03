import Storage from "expo-sqlite/kv-store";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Linking, Platform, View } from "react-native";
import { TextLink } from "@/components/TextLink";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { applyProposal } from "../lib/adaptdb";
import { PlanningPausedError } from "../lib/planlock";
import { flagFromText } from "../onboarding/db";
import { redFlagRecordOf } from "../onboarding/steps";
import { loadConfig, syncNow } from "../sync";
import { buildRequest, ERROR_TEXT, formatCitations, sendChat, type ChatError, type Proposal, type Reply } from "./chat";

type Item = { role: "user" | "assistant"; content: string; reply?: Reply; done?: Record<number, "applied" | "dismissed"> };
const KEY = "coach.conversation";

function ProposalCard({ p, state, onApply, onDismiss }: { p: Proposal; state?: "applied" | "dismissed"; onApply: () => void; onDismiss: () => void }) {
  const c = p.change;
  return (
    <Card className="mt-2 gap-1 border-primary px-3 py-3">
      <Text className="font-body-bold">Proposed change: {c.kind} ({p.session.title}, {p.session.date})</Text>
      <Text>{c.from} to {c.to}</Text>
      {!!c.reason && <Text variant="muted">{c.reason}</Text>}
      {state ? (
        <Text variant="muted" className="mt-1">{state === "applied" ? "Applied to your plan." : "Dismissed."}</Text>
      ) : (
        <View className="mt-2 flex-row gap-2">
          <Button size="sm" onPress={onApply}><Text>Apply</Text></Button>
          <Button size="sm" variant="quiet" onPress={onDismiss}><Text>Dismiss</Text></Button>
        </View>
      )}
    </Card>
  );
}

function Bubble({ m, onResolve }: { m: Item; onResolve: (k: number, s: "applied" | "dismissed") => void }) {
  const mine = m.role === "user";
  const red = m.reply?.redFlag;
  const f = m.reply ? formatCitations(m.content, m.reply.citations) : { text: m.content, chips: [] };
  return (
    <View
      className={cn(
        "mb-2 max-w-[85%] rounded-xl px-3 py-2.5",
        mine ? "self-end bg-primary" : "self-start bg-secondary",
        red && "border-2 border-stop bg-card",
      )}
    >
      {red && <Text className="mb-1 font-body-bold text-stop">Stop and get this checked</Text>}
      <Text className={cn(mine && "text-primary-foreground")}>{f.text}</Text>
      {f.chips.map((c) => (
        <Button key={c.n} variant="quiet" size="sm" className="mt-1.5 self-start" onPress={() => void Linking.openURL(c.url)}>
          <Text>[{c.n}] {c.label}</Text>
        </Button>
      ))}
      {m.reply?.refusals.map((r, k) => (
        <Text key={k} className="mt-1.5 text-stop">{r}</Text>
      ))}
      {m.reply?.proposals.map((p, k) => (
        <ProposalCard
          key={k}
          p={p}
          state={m.done?.[k]}
          onApply={() => onResolve(k, "applied")}
          onDismiss={() => onResolve(k, "dismissed")}
        />
      ))}
    </View>
  );
}

export default function CoachScreen() {
  const [items, setItems] = useState<Item[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ChatError>();
  const [paused, setPaused] = useState<string>();
  const list = useRef<FlatList<Item>>(null);

  useEffect(() => {
    void Storage.getItem(KEY).then((s) => {
      try {
        if (s) setItems(JSON.parse(s) as Item[]);
      } catch {
        /* corrupt saved chat: start fresh */
      }
    });
  }, []);

  async function resolve(i: number, k: number, s: "applied" | "dismissed") {
    const p = items[i]?.reply?.proposals[k];
    if (!p || items[i]?.done?.[k]) return;
    if (s === "applied") {
      try {
        await applyProposal(p);
      } catch (e) {
        if (!(e instanceof PlanningPausedError)) throw e;
        setPaused(e.message); // card stays as it was, nothing applied
        return;
      }
      setPaused(undefined);
      void syncNow().catch(() => undefined); // saved locally already; sync retries later
    }
    const next = items.map((it, j) => (j === i ? { ...it, done: { ...it.done, [k]: s } } : it));
    setItems(next);
    await Storage.setItem(KEY, JSON.stringify(next)).catch(() => undefined);
  }

  async function send() {
    const q = text.trim();
    if (!q || busy) return;
    setBusy(true);
    setError(undefined);
    const cfg = await loadConfig();
    if (cfg) await syncNow().catch(() => undefined); // coach sees recent logs; a failed sync never blocks the send
    const res = await sendChat(cfg, buildRequest(items, q).messages);
    if (res.ok) {
      // The server says a red flag was raised but sends no record id, so match the record on the phone with the same phrases; planning locks as for a tapped answer.
      const flagged = res.reply.redFlag ? redFlagRecordOf(q) : undefined;
      if (flagged) await flagFromText(flagged.id);
      const next: Item[] = [...items, { role: "user", content: q }, { role: "assistant", content: res.reply.text, reply: res.reply }];
      setItems(next);
      setText("");
      await Storage.setItem(KEY, JSON.stringify(next)).catch(() => undefined);
    } else setError(res.error);
    setBusy(false);
  }

  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <FlatList
        ref={list}
        className="flex-1"
        contentContainerClassName="p-5"
        data={items}
        keyExtractor={(_, i) => String(i)}
        renderItem={({ item, index }) => <Bubble m={item} onResolve={(k, s) => void resolve(index, k, s)} />}
        onContentSizeChange={() => list.current?.scrollToEnd()}
        ListEmptyComponent={<Text variant="muted">Ask about training, recovery or your plan. The coach reads your synced logs and cites its sources.</Text>}
      />
      {paused && (
        <View className="border-t border-stop bg-card px-5 py-3">
          <Text className="text-stop">{paused}</Text>
        </View>
      )}
      {error && (
        <View className="border-t border-watch bg-card px-5 py-3">
          <Text className="text-watch">{ERROR_TEXT[error]}</Text>
          {(error === "notConfigured" || error === "badToken") && <TextLink href="/settings">Open Settings</TextLink>}
        </View>
      )}
      <View className="flex-row items-center gap-2 border-t border-border px-5 py-2">
        <Input className="flex-1" value={text} onChangeText={setText} placeholder="Ask the coach" multiline={false} onSubmitEditing={() => void send()} returnKeyType="send" />
        {busy ? (
          <ActivityIndicator />
        ) : (
          <Button onPress={() => void send()}>
            <Text>Send</Text>
          </Button>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}
