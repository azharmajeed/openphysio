import { useRouter } from "expo-router";
import { colors } from "@openphysio/ui-tokens";
import { Uniwind, useUniwind } from "uniwind";
import { Mic, Plus, RefreshCw } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { EmptyState, ErrorState } from "@/components/EmptyState";
import { BodyMap } from "@/components/BodyMap";
import { ConnectionBadge } from "@/components/ConnectionBadge";
import { DosePill } from "@/components/DosePill";
import { IconButton } from "@/components/IconButton";
import { MediaFrame } from "@/components/MediaFrame";
import { Ring } from "@/components/Ring";
import { SourceChip } from "@/components/SourceChip";
import { StatTile } from "@/components/StatTile";
import { TapeMark } from "@/components/TapeMark";
import { WeekStrip } from "@/components/WeekStrip";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Text } from "@/components/ui/text";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { addDays, ymd } from "../lib/plan";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-3">
      <Text variant="large">{title}</Text>
      {children}
    </View>
  );
}

/** Dev-only: every base component in its states (linked from Settings when __DEV__). */
export default function Gallery() {
  const router = useRouter();
  const { theme } = useUniwind();
  const [on, setOn] = useState(true);
  const [seg, setSeg] = useState("week");
  const [tab, setTab] = useState("a");
  const [picked, setPicked] = useState(["quads"]);
  const toggle = (m: string) => setPicked((p) => (p.includes(m) ? p.filter((x) => x !== m) : [...p, m]));
  const today = ymd(new Date());
  const start = addDays(today, -2);
  const sessions = [
    { date: start, type: "gym", status: "done" },
    { date: addDays(start, 1), type: "run", status: "done" },
    { date: addDays(start, 1), type: "mobility", status: "done" },
    { date: addDays(start, 2), type: "gym", status: "planned" },
    { date: addDays(start, 4), type: "swim", status: "planned" },
  ];

  return (
    <ScrollView className="bg-background" contentContainerClassName="gap-6 p-4 pb-12">
      <Section title="Theme (gallery only)">
        <Button variant="quiet" onPress={() => Uniwind.setTheme(theme === "dark" ? "light" : "dark")}>
          <Text>Switch to {theme === "dark" ? "light" : "dark"}</Text>
        </Button>
      </Section>

      <Section title="Type scale">
        <View className="gap-2">
          <Text variant="caption">Caption 13/18 - Source: Cochrane 2020</Text>
          <Text variant="body">Body 15/22 - Keep the knee tracking over your toes.</Text>
          <Text variant="body-large">Body large 17/24 - Goblet squat</Text>
          <Text variant="title">Title 22/26 - Single-leg Romanian deadlift</Text>
          <Text variant="screen-title">Screen title 30/32</Text>
          <Text variant="metric">0123456789 44</Text>
          <Text variant="counter">72</Text>
        </View>
      </Section>

      <Section title="Buttons (primary and quiet 52, lg 48, md 40, sm 32)">
        <Button variant="primary" size="xl"><Text>Start session</Text></Button>
        <Button variant="quiet" size="xl"><Text>Add to routine</Text></Button>
        <View className="flex-row flex-wrap items-center gap-2">
          <Button size="sm"><Text>Small</Text></Button>
          <Button><Text>Medium</Text></Button>
          <Button size="lg"><Text>Large</Text></Button>
          <Button variant="outline"><Text>Outline</Text></Button>
          <Button variant="secondary"><Text>Secondary</Text></Button>
          <Button variant="destructive"><Text>Destructive</Text></Button>
          <Button disabled><Text>Disabled</Text></Button>
        </View>
        <View className="flex-row items-center gap-2">
          <IconButton icon={Plus} label="Add" />
          <IconButton icon={RefreshCw} label="Refresh" variant="outline" />
        </View>
      </Section>

      <Section title="StatTile">
        <View className="flex-row gap-3">
          <StatTile className="flex-1" value="82" label="Readiness" state="good" trend="up" />
          <StatTile className="flex-1" value="61" label="Load" state="watch" trend="down" />
          <StatTile className="flex-1" value="5" label="Day streak" />
        </View>
        <StatTile value="3" label="Pain flags" state="stop" />
      </Section>

      <Section title="Ring">
        <View className="flex-row gap-4">
          <Ring value={0.8} label="80%" state="good" />
          <Ring value={0.5} label="50%" state="watch" />
          <Ring value={0.2} label="20%" state="stop" />
          <Ring value={0.65} label="65%" size={72} />
        </View>
      </Section>

      <Section title="WeekStrip">
        <Card className="p-3">
          <WeekStrip start={start} today={today} sessions={sessions} onDayPress={() => {}} />
        </Card>
      </Section>

      <Section title="EmptyState / ErrorState">
        <Card>
          <EmptyState message="No sessions yet." action={{ label: "Generate plan", onPress: () => {} }} />
        </Card>
        <Card>
          <ErrorState message="Could not load your plan." action={{ label: "Retry", onPress: () => {} }} />
        </Card>
      </Section>

      <Section title="Input / Switch">
        <View className="justify-center">
          <Input placeholder="Ask or search" />
          <View className="absolute right-3"><Mic size={20} color={colors[theme].foreground} /></View>
        </View>
        <Input placeholder="Server URL" />
        <Input placeholder="Disabled" editable={false} />
        <View className="flex-row items-center gap-3">
          <Switch checked={on} onCheckedChange={setOn} />
          <Text>{on ? "On" : "Off"}</Text>
        </View>
      </Section>

      <Section title="Segmented control (toggle group)">
        <ToggleGroup type="single" value={seg} onValueChange={(v) => v && setSeg(v)}>
          <ToggleGroupItem value="week"><Text>Week</Text></ToggleGroupItem>
          <ToggleGroupItem value="month"><Text>Month</Text></ToggleGroupItem>
          <ToggleGroupItem value="year"><Text>Year</Text></ToggleGroupItem>
        </ToggleGroup>
      </Section>

      <Section title="Tabs">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="a"><Text>One</Text></TabsTrigger>
            <TabsTrigger value="b"><Text>Two</Text></TabsTrigger>
          </TabsList>
          <TabsContent value="a"><Text className="pt-2">First tab</Text></TabsContent>
          <TabsContent value="b"><Text className="pt-2">Second tab</Text></TabsContent>
        </Tabs>
      </Section>

      <Section title="Badge / Avatar / Separator / Skeleton">
        <View className="flex-row items-center gap-2">
          <Badge><Text>Default</Text></Badge>
          <Badge variant="secondary"><Text>Secondary</Text></Badge>
          <Badge variant="outline"><Text>Outline</Text></Badge>
          <Badge variant="rehab"><Text>Rehab</Text></Badge>
          <Badge variant="source"><Text>Source: grade B</Text></Badge>
          <Avatar alt="Azhar"><AvatarFallback><Text>AM</Text></AvatarFallback></Avatar>
        </View>
        <Separator />
        <View className="gap-2">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </View>
      </Section>

      <Section title="TapeMark (bar, label; selected toggles carry it too)">
        <TapeMark className="w-32" />
        <View className="flex-row gap-2">
          <TapeMark>Protected</TapeMark>
          <TapeMark tone="skin">Rehab</TapeMark>
        </View>
      </Section>

      <Section title="DosePill (tap to edit, or display only)">
        <View className="flex-row flex-wrap items-center gap-2">
          <DosePill sets={3} amount={10} unit="reps" onEdit={() => {}} />
          <DosePill sets={3} amount={30} unit="seconds" onEdit={() => {}} />
          <DosePill sets={1} amount={20} unit="minutes" />
        </View>
      </Section>

      <Section title="SourceChip">
        <View className="flex-row flex-wrap gap-2">
          <SourceChip grade="B" citation="Cochrane 2020" review="source-checked" />
          <SourceChip grade="C" citation="Coaching convention" review="clinician-reviewed" />
          <SourceChip review="draft" />
        </View>
      </Section>

      <Section title="ConnectionBadge">
        <View className="gap-1">
          <ConnectionBadge state="phone" />
          <ConnectionBadge state="laptop" />
          <ConnectionBadge state="ai" model="Gemini Flash" />
        </View>
      </Section>

      <Section title="MediaFrame: image pair (dumbbell_lunge)">
        <MediaFrame exerciseId="dumbbell_lunge" />
      </Section>
      <Section title="MediaFrame: GIF, close match (bodyweight_squat)">
        <MediaFrame exerciseId="bodyweight_squat" />
      </Section>
      <Section title="MediaFrame: video URL">
        <MediaFrame exerciseId="bodyweight_squat" videoUrl="https://wger.de/media/exercise-video/615/341081aa-218d-4011-8e71-fe3ffde3a20e.mp4" />
      </Section>
      <Section title="MediaFrame: no demo (hip_thrust)">
        <MediaFrame exerciseId="hip_thrust" />
      </Section>

      <Section title="BodyMap: front and back, off / primary (tape) / secondary (skin) / injured ring (knee), tap to toggle">
        <View className="flex-row justify-around">
          <BodyMap view="front" primary={picked} secondary={["calves"]} injured={[{ area: "knee", side: "left" }]} onPress={toggle} height={240} />
          <BodyMap view="back" primary={["glutes"]} secondary={["hamstrings", "lower_back"]} injured={[{ area: "knee", side: "left" }]} height={240} />
        </View>
        <Text variant="caption">Selected: {picked.join(", ") || "none"}</Text>
      </Section>

      <Section title="Dialog / Sheet">
        <View className="flex-row gap-2">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline"><Text>Open dialog</Text></Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Delete session?</DialogTitle>
                <DialogDescription>This cannot be undone.</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose asChild><Button variant="outline"><Text>Cancel</Text></Button></DialogClose>
                <DialogClose asChild><Button variant="destructive"><Text>Delete</Text></Button></DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Button variant="outline" onPress={() => router.push("/gallery-sheet")}><Text>Open sheet</Text></Button>
        </View>
      </Section>
    </ScrollView>
  );
}
