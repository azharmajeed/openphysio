import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { Play } from "lucide-react-native";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { AccessibilityInfo, AppState, Dimensions, Pressable, View } from "react-native";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { cachedLoop } from "@/media/store";
import { useVideoState } from "@/media/flags";
import { pickDemo, videoEntryFor } from "@/media/pick";
import { VideoControls } from "./VideoControls";
import { exerciseMedia } from "@openphysio/catalog";
import { closeNote, credit, demoFor, primaryMuscles, type Demo, type MediaEntry } from "./media";
import { mediaFiles } from "./mediaMap.gen";

const FRAME_MS = 600;
const POLL_MS = 400;

/** True while the view is inside the window and the app is in the foreground (demos pause otherwise). */
function useVisible() {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [onScreen, setOnScreen] = useState(true);
  const [foreground, setForeground] = useState(AppState.currentState === "active");
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => setForeground(s === "active"));
    // ponytail: polling measureInWindow, no scroll-position plumbing; swap for a viewability callback if a list needs it
    const id = setInterval(
      () =>
        ref.current?.measureInWindow((_x, y, _w, h) => {
          const win = Dimensions.get("window").height;
          setOnScreen(h > 0 && y < win && y + h > 0);
        }),
      POLL_MS,
    );
    return () => {
      sub.remove();
      clearInterval(id);
    };
  }, []);
  return { ref, visible: onScreen && foreground };
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    return () => sub.remove();
  }, []);
  return reduced;
}

function Pair({ files, playing }: { files: string[]; playing: boolean }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!playing) return setI(0);
    const id = setInterval(() => setI((n) => (n + 1) % files.length), FRAME_MS);
    return () => clearInterval(id);
  }, [playing, files.length]);
  return <Image source={mediaFiles[files[i]!]} contentFit="contain" style={{ flex: 1 }} />;
}

function Gif({ file, playing }: { file: string; playing: boolean }) {
  const ref = useRef<Image>(null);
  useEffect(() => {
    // the native view can be gone before the effect runs (scrolled out, remounted); nothing to do then
    (playing ? ref.current?.startAnimating() : ref.current?.stopAnimating())?.catch(() => {});
  }, [playing]);
  return <Image ref={ref} source={mediaFiles[file]} autoplay={false} contentFit="contain" style={{ flex: 1 }} />;
}

function Video({ url, playing }: { url: string; playing: boolean }) {
  const player = useVideoPlayer(url, (p) => {
    p.loop = true;
    p.muted = true;
  });
  useEffect(() => {
    if (playing) player.play();
    else player.pause();
  }, [playing, player]);
  return <VideoView player={player} contentFit="contain" nativeControls style={{ flex: 1 }} />;
}

function Fallback({ muscles }: { muscles: string[] }) {
  return (
    <View className="flex-1 items-center justify-center gap-1 p-4">
      <Text className="text-[#1D2B33] text-[15px] font-body-bold">No demo yet</Text>
      {muscles.length ? <Text className="text-center text-[13px] text-[#4A5A62]">Works: {muscles.join(", ")}</Text> : null}
    </View>
  );
}

/** Local URI of this exercise's cached server loop; undefined until it is cached (offline and cellular stay undefined). */
function useLoop(exerciseId: string, enabled: boolean) {
  const [uri, setUri] = useState<string>();
  useEffect(() => {
    setUri(undefined);
    if (!enabled) return;
    let live = true;
    cachedLoop(exerciseId).then((u) => live && setUri(u), () => {});
    return () => {
      live = false;
    };
  }, [exerciseId, enabled]);
  return uri;
}

type Props = { exerciseId: string; videoUrl?: string; className?: string };

/**
 * Demo for an exercise: a cached server video loop (Wi-Fi fetch), else the image pair (600 ms a frame) or GIF, else a muscle-name fallback; or a given video URL.
 * Pauses off-screen and in the background; with reduced motion it shows a still frame and a play button.
 * The panel stays light in both themes (the images are drawn for a light ground).
 */
export function MediaFrame({ exerciseId, videoUrl, className }: Props) {
  const { hidden } = useVideoState();
  const entries = exerciseMedia.entries as MediaEntry[];
  const hasVideo = !videoUrl && !!videoEntryFor(entries, exerciseId);
  const videoEntry = videoUrl ? undefined : videoEntryFor(entries, exerciseId, hidden);
  const loop = useLoop(exerciseId, !!videoEntry);
  const demo: Demo = videoUrl ? demoFor(exerciseId, videoUrl) : pickDemo(demoFor(exerciseId), loop, videoEntry);
  const { ref, visible } = useVisible();
  const reduced = useReducedMotion();
  const [userPlay, setUserPlay] = useState(false);
  const still = reduced && !userPlay;
  const playing = visible && !still;
  const entry = demo.kind === "none" ? undefined : demo.entry;
  const note = closeNote(entry);
  const resized = !videoUrl && demo.kind === "video";
  return (
    <View ref={ref} collapsable={false} className={cn("overflow-hidden rounded-media border border-border bg-[#FFFFFF] dark:bg-[#E9EEEA]", className)}>
      <View className="aspect-[4/3]" accessibilityLabel={`Demo for ${exerciseId.replaceAll("_", " ")}`}>
        {demo.kind === "pair" ? <Pair files={demo.files} playing={playing} /> : null}
        {demo.kind === "gif" ? <Gif file={demo.files[0]!} playing={playing} /> : null}
        {demo.kind === "image" ? <Image source={mediaFiles[demo.files[0]!]} contentFit="contain" style={{ flex: 1 }} /> : null}
        {demo.kind === "video" ? <Video url={demo.url} playing={playing} /> : null}
        {demo.kind === "none" ? <Fallback muscles={primaryMuscles(exerciseId)} /> : null}
        {still && (demo.kind === "pair" || demo.kind === "gif" || demo.kind === "video") ? (
          <Pressable
            onPress={() => setUserPlay(true)}
            accessibilityRole="button"
            accessibilityLabel="Play demo"
            className="absolute inset-0 items-center justify-center">
            <View className="size-14 items-center justify-center rounded-full bg-primary">
              <Icon as={Play} className="size-6 text-primary-foreground" />
            </View>
          </Pressable>
        ) : null}
      </View>
      {entry ? (
        <View className="gap-0.5 px-3 pb-2 pt-1">
          {note ? <Text className="text-[12px] leading-[16px] text-[#1D2B33] font-body-medium">{note}</Text> : null}
          <Text className="text-[11px] leading-[14px] text-[#4A5A62]">{credit(entry)}{resized ? " (resized)" : ""}</Text>
        </View>
      ) : null}
      {hasVideo ? <VideoControls exerciseId={exerciseId} /> : null}
    </View>
  );
}
