import { ScrollView, View } from "react-native";
import { InfoSheet } from "@/components/InfoSheet";
import { SourceChip } from "@/components/SourceChip";
import { Text } from "@/components/ui/text";
import { whyHow } from "./whyHow";

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <View className="gap-1">
    <Text variant="small" className="text-muted-foreground uppercase">
      {title}
    </Text>
    {children}
  </View>
);

/** Simple "Why and how" for one exercise (the full exercise page is M41). */
export function WhyHowSheet({ exerciseId, name, open, onClose }: { exerciseId: string; name: string; open: boolean; onClose: () => void }) {
  const w = whyHow(exerciseId);
  const empty = !w.primary.length && !w.purpose && !w.cues.length && !w.mistakes.length;
  return (
    <InfoSheet open={open} onClose={onClose} title={`Why and how: ${name}`}>
      <ScrollView className="max-h-[420px]" contentContainerClassName="gap-4">
        {empty && <Text variant="muted">Nothing written for this exercise yet.</Text>}
        {w.primary.length > 0 && (
          <Section title="Works">
            <Text variant="body">{w.primary.join(", ")}</Text>
            {w.secondary.length > 0 && <Text variant="muted">Also: {w.secondary.join(", ")}</Text>}
          </Section>
        )}
        {w.purpose && (
          <Section title="Why">
            <Text variant="body">{w.purpose}</Text>
          </Section>
        )}
        {w.cues.length > 0 && (
          <Section title="How">
            {w.cues.map((c) => (
              <Text key={c} variant="body">
                {c}
              </Text>
            ))}
          </Section>
        )}
        {w.mistakes.length > 0 && (
          <Section title="Common mistakes">
            {w.mistakes.map((m) => (
              <View key={m.description}>
                <Text variant="body">{m.description}</Text>
                {m.fix ? <Text variant="muted">Fix: {m.fix}</Text> : null}
              </View>
            ))}
          </Section>
        )}
        {w.sources.length > 0 && (
          <Section title="Sources">
            <View className="flex-row flex-wrap gap-2">
              {w.sources.map((s) => (
                <SourceChip key={s.id} grade={s.grade} citation={s.label} review={s.review === "rejected" ? "draft" : s.review} detail={s.detail} />
              ))}
            </View>
          </Section>
        )}
      </ScrollView>
    </InfoSheet>
  );
}
