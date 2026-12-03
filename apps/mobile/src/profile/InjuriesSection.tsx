import { BODY_AREAS, IRRITABILITY, SIDES, VOICE_SCHEMAS, type BodyArea, type Irritability, type Side } from "@openphysio/core";
import { INJURY_TYPES } from "@openphysio/knowledge";
import { useState } from "react";
import { Modal, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Choice } from "@/components/Choice";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { injuryParser, MicButton, MicSheet, type FieldSpec } from "../voice";
import { removeInjury, saveInjury, type Injury, type InjuryDraft } from "./db";
import { Field } from "./Field";
import { criterionText, humanizeId, stagesFor } from "./model";

const opts = <T extends string>(xs: readonly T[]) => xs.map((id) => ({ id, label: humanizeId(id) }));
const INJURY_FIELDS: FieldSpec[] = [
  { key: "bodyArea", label: "Area", kind: "choice", options: opts(BODY_AREAS) },
  { key: "side", label: "Side", kind: "choice", options: opts(SIDES) },
  { key: "note", label: "What it does", kind: "text" },
];
const STATUS = opts(["active", "recovering", "resolved"]);

const draftOf = (i: Injury): InjuryDraft => ({
  id: i.id, bodyArea: i.bodyArea, side: i.side, injuryType: i.injuryType, stageId: i.stageId, irritability: i.irritability, behaviour: i.behaviour, status: i.status,
});

/** The stages for the injury; the person picks one, and each shows the record's criteria. Moving up is their call (J4). */
function StagePicker({ d, set }: { d: InjuryDraft; set: (p: Partial<InjuryDraft>) => void }) {
  const stages = stagesFor(d.bodyArea, d.injuryType);
  if (!stages.length) return <Text variant="muted">No stages are written for this area yet. The plan treats it as a sore area to avoid.</Text>;
  return (
    <View className="gap-2">
      {stages.map((s) => {
        const on = s.id === d.stageId;
        return (
          <Card key={s.id} className={`gap-1 px-3 py-3 ${on ? "border-primary" : ""}`}>
            <Button size="lg" variant={on ? "default" : "quiet"} accessibilityLabel={`Stage ${s.order}: ${s.name}`} onPress={() => set({ stageId: s.id })}>
              <Text>{`Stage ${s.order}: ${s.name}${on ? " (yours)" : ""}`}</Text>
            </Button>
            <Text variant="caption" className="text-muted-foreground">{s.aim}</Text>
            <Text variant="caption" className="font-body-bold">To move on, all of:</Text>
            {s.progressCriteria.map((c, n) => (
              <Text key={n} variant="caption" className="text-muted-foreground">{`• ${criterionText(c)}`}</Text>
            ))}
          </Card>
        );
      })}
    </View>
  );
}

/** Full-screen editor with Save and Cancel pinned at the bottom, so they stay in reach however long the stage list is. */
function InjuryEditor({ initial, onDone }: { initial: InjuryDraft; onDone: (saved: boolean) => void }) {
  const [d, setD] = useState(initial);
  const [behaviour, setBehaviour] = useState(initial.behaviour.join(", "));
  const [mic, setMic] = useState(false);
  const insets = useSafeAreaInsets();
  const set = (p: Partial<InjuryDraft>) => setD((s) => ({ ...s, ...p }));
  const isNew = !initial.id;
  return (
    <Modal animationType="slide" onRequestClose={() => onDone(false)}>
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <ScrollView contentContainerClassName="gap-4 p-4">
          <View className="flex-row items-center justify-between">
            <Text variant="title">{isNew ? "Add an injury" : `${humanizeId(d.bodyArea)} injury`}</Text>
            <MicButton label="Tell the injury story" onPress={() => setMic(true)} />
          </View>
          {isNew && (
            <Field label="Area">
              <Choice options={opts(BODY_AREAS)} value={d.bodyArea} onChange={(a: BodyArea) => set({ bodyArea: a, stageId: null })} label="Body area" />
            </Field>
          )}
          <Field label="Side">
            <Choice options={opts(SIDES)} value={d.side} onChange={(s: Side) => set({ side: s })} label="Side" />
          </Field>
          <Field label="Type" hint="If it matches one of these. Leave it if not.">
            <Choice options={opts(INJURY_TYPES)} value={d.injuryType} onChange={(t) => set({ injuryType: d.injuryType === t ? null : t, stageId: null })} label="Injury type" />
          </Field>
          <Field label="Stage" hint="You set the stage. These are the records' criteria for each.">
            <StagePicker d={d} set={set} />
          </Field>
          <Field label="Irritability" hint="How easily it flares: low, moderate or high.">
            <Choice options={opts(IRRITABILITY)} value={d.irritability} onChange={(v: Irritability) => set({ irritability: v })} label="Irritability" />
          </Field>
          <Field label="Behaviour" hint="What it does, separated by commas, like worse after sitting.">
            <Input value={behaviour} onChangeText={setBehaviour} accessibilityLabel="Behaviour" />
          </Field>
          <Field label="Status">
            <Choice options={STATUS} value={d.status} onChange={(status) => set({ status: status as InjuryDraft["status"] })} label="Status" />
          </Field>
        </ScrollView>
        <MicSheet
          open={mic}
          onClose={() => setMic(false)}
          title="Tell me about it"
          fields={isNew ? INJURY_FIELDS : INJURY_FIELDS.slice(1)}
          schema={VOICE_SCHEMAS.injury}
          parse={injuryParser}
          onConfirm={(v) => {
            // Fills the form; the injury is saved by the form's own Save injury.
            set({ ...(isNew && v.bodyArea ? { bodyArea: v.bodyArea as BodyArea, stageId: null } : {}), ...(v.side ? { side: v.side } : {}) });
            if (v.note) setBehaviour((b) => (b ? `${b}, ${v.note}` : v.note!));
          }}
        />
        <View className="flex-row gap-2 border-t border-border bg-card p-4" style={{ paddingBottom: insets.bottom + 16 }}>
          <Button
            size="lg"
            className="flex-1"
            onPress={() => void saveInjury({ ...d, behaviour: behaviour.split(",").map((b) => b.trim()).filter(Boolean) }).then(() => onDone(true))}>
            <Text>Save injury</Text>
          </Button>
          <Button size="lg" variant="quiet" className="flex-1" onPress={() => onDone(false)}>
            <Text>Cancel</Text>
          </Button>
        </View>
      </View>
    </Modal>
  );
}

const NEW: InjuryDraft = { bodyArea: "knee", side: null, injuryType: null, stageId: null, irritability: null, behaviour: [], status: "active" };

/** Injuries: list with the chosen stage; add or edit opens the editor. Every save calls onSaved so Profile can offer "See what changes". */
export function InjuriesSection({ injuries, onSaved }: { injuries: Injury[]; onSaved: () => void }) {
  const [editing, setEditing] = useState<InjuryDraft | null>(null);
  return (
    <View className="gap-2">
      {editing && (
        <InjuryEditor
          key={editing.id ?? "new"}
          initial={editing}
          onDone={(saved) => {
            setEditing(null);
            if (saved) onSaved();
          }}
        />
      )}
      <Text variant="title">Injuries</Text>
      {!injuries.length && <Text variant="muted">None entered. Add one and every screen takes it into account.</Text>}
      {injuries.map((i) => {
        const stage = stagesFor(i.bodyArea, i.injuryType).find((s) => s.id === i.stageId);
        return (
          <Card key={i.id} className="gap-1 px-4 py-3">
            <Text className="font-body-bold">{`${humanizeId(i.bodyArea)}${i.side ? `, ${i.side}` : ""} (${i.status})`}</Text>
            <Text variant="muted">{stage ? `Stage ${stage.order}: ${stage.name}` : "No stage chosen"}</Text>
            <View className="flex-row gap-2">
              <Button size="sm" variant="quiet" accessibilityLabel={`Edit ${i.bodyArea} injury`} onPress={() => setEditing(draftOf(i))}>
                <Text>Edit</Text>
              </Button>
              <Button size="sm" variant="quiet" accessibilityLabel={`Remove ${i.bodyArea} injury`} onPress={() => void removeInjury(i.id).then(onSaved)}>
                <Text>Remove</Text>
              </Button>
            </View>
          </Card>
        );
      })}
      <Button variant="quiet" size="lg" onPress={() => setEditing(NEW)}>
        <Text>Add an injury</Text>
      </Button>
    </View>
  );
}
