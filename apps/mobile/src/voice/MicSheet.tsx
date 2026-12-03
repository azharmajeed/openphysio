import { Mic } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, Vibration, View } from "react-native";
import { Choice } from "@/components/Choice";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { interpret, type Fields, type Interpreter } from "./interpret";
import { SafetyStop } from "./SafetyStop";
import { useSpeech } from "./useSpeech";

const CONFIRM_BUZZ_MS = 30;

/** One field the sheet shows. `key` is a key of the screen's zod schema. */
export type FieldSpec =
  | { key: string; label: string; kind: "number"; unit?: string }
  | { key: string; label: string; kind: "text" }
  | { key: string; label: string; kind: "choice"; options: { id: string; label: string }[] };

type Props<T> = Interpreter<T> & {
  open: boolean;
  onClose: () => void;
  title: string;
  fields: FieldSpec[];
  /** Called once with schema-valid values when the person taps Confirm. Nothing is saved before that. */
  onConfirm: (values: Partial<T>) => void | Promise<void>;
  /** Called after a red-flag phrase stopped the sheet (the screen may pause its own flow, pattern 4.5). */
  onSafetyStop?: () => void;
};

/**
 * Pattern 4.1 for every input screen: hold to speak, live transcript, release -> fields beside the transcript,
 * unsure fields in the watch colour, edit by typing or say it again, Confirm saves. A red-flag phrase shows the
 * safety stop instead of fields.
 */
export function MicSheet<T>({ open, onClose, title, fields, onConfirm, onSafetyStop, ...cfg }: Props<T>) {
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [unsure, setUnsure] = useState<string[]>([]);
  const [transcript, setTranscript] = useState("");
  const [note, setNote] = useState("");
  const [stopReply, setStopReply] = useState<string | null>(null);
  const cfgRef = useRef(cfg);
  cfgRef.current = cfg;

  const speech = useSpeech(async (said) => {
    setTranscript(said);
    const out = await interpret(said, cfgRef.current);
    if (out.kind === "stop") {
      setDraft({});
      setUnsure([]);
      setNote("");
      setStopReply(out.reply);
      onSafetyStop?.();
    } else if (out.kind === "empty") setNote("I did not catch a value. Say it again or type it.");
    else {
      setNote("");
      const v = out.values as Fields;
      setDraft(Object.fromEntries(fields.filter((f) => v[f.key] !== undefined).map((f) => [f.key, String(v[f.key])])));
      setUnsure(out.uncertain);
    }
  });

  useEffect(() => {
    if (open) return;
    setDraft({});
    setUnsure([]);
    setTranscript("");
    setNote("");
    speech.reset();
  }, [open]);

  const set = (k: string, v: string) => {
    setDraft((d) => ({ ...d, [k]: v }));
    setUnsure((u) => u.filter((x) => x !== k));
    setNote("");
  };

  const built = (): Fields => {
    const out: Fields = {};
    for (const f of fields) {
      const t = draft[f.key]?.trim();
      if (!t) continue;
      if (f.kind !== "number") out[f.key] = t;
      else if (Number.isFinite(Number(t))) out[f.key] = Number(t);
    }
    return out;
  };

  const confirm = async () => {
    const r = cfg.schema.safeParse(built());
    if (!r.success) {
      const bad = new Set(r.error.issues.map((i) => String(i.path[0])));
      setNote(`Check: ${fields.filter((f) => bad.has(f.key)).map((f) => f.label).join(", ") || "the values"}`);
      return;
    }
    try {
      Vibration.vibrate(CONFIRM_BUZZ_MS);
    } catch {
      /* no vibrator: fine */
    }
    await onConfirm(r.data);
    onClose();
  };

  const hasValues = Object.keys(built()).length > 0;
  const shown = speech.listening ? speech.heard : transcript;
  const status = !speech.available
    ? "Voice needs the on-device speech model. Check Settings, or type the values."
    : speech.listening
      ? "Listening..."
      : "Hold the mic and speak";

  return (
    <>
      <Modal visible={open && stopReply === null} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
        <Pressable className="flex-1 bg-black/40" onPress={onClose} accessibilityLabel="Close" />
        <View className="bg-card max-h-[85%] rounded-t-sheet p-5 pb-8">
          <ScrollView contentContainerClassName="gap-3">
            <Text variant="title">{title}</Text>
            <View className="items-center gap-2">
              <Pressable
                disabled={!speech.available}
                onPressIn={() => void speech.start()}
                onPressOut={speech.stop}
                accessibilityRole="button"
                accessibilityLabel={speech.listening ? "Listening" : "Hold to speak"}
                className={cn("size-20 items-center justify-center rounded-full", speech.listening ? "bg-primary" : "bg-muted", !speech.available && "opacity-40")}>
                <Icon as={Mic} className={cn("size-8", speech.listening && "text-primary-foreground")} />
              </Pressable>
              <Text variant="caption" className="text-muted-foreground text-center">{status}</Text>
            </View>
            {shown !== "" && (
              <View className="bg-muted gap-1 rounded-2xl p-3">
                <Text variant="caption" className="text-muted-foreground">Heard</Text>
                <Text variant="body">{shown}</Text>
              </View>
            )}
            {fields.map((f) => {
              const flagged = unsure.includes(f.key);
              return (
                <View key={f.key} className={cn("gap-1 rounded-2xl border p-3", flagged ? "border-watch" : "border-border")}>
                  <Text className="font-body-bold">{f.kind === "number" && f.unit ? `${f.label} (${f.unit})` : f.label}</Text>
                  {f.kind === "choice" ? (
                    <Choice label={f.label} options={f.options} value={draft[f.key] ?? null} onChange={(id) => set(f.key, id)} />
                  ) : (
                    <Input
                      value={draft[f.key] ?? ""}
                      onChangeText={(t) => set(f.key, t)}
                      keyboardType={f.kind === "number" ? "decimal-pad" : "default"}
                      accessibilityLabel={f.label}
                    />
                  )}
                  {flagged && <Text variant="caption" className="text-watch">Not sure I heard this right. Check it.</Text>}
                </View>
              );
            })}
            {note !== "" && <Text variant="caption" className="text-watch">{note}</Text>}
            <Button size="xl" disabled={!hasValues} onPress={() => void confirm()}>
              <Text>Confirm</Text>
            </Button>
            <Button variant="quiet" onPress={onClose}>
              <Text>Cancel</Text>
            </Button>
          </ScrollView>
        </View>
      </Modal>
      {open && stopReply !== null && (
        <SafetyStop
          reply={stopReply}
          onClose={() => {
            setStopReply(null);
            onClose();
          }}
        />
      )}
    </>
  );
}
