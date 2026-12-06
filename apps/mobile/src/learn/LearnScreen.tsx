import { useState } from "react";
import { View } from "react-native";
import { Choice } from "@/components/Choice";
import LibraryScreen from "../library/LibraryScreen";
import VideosView from "./VideosView";

/** Learn opens on Exercises (the library); Videos is the feed and channels. */
export default function LearnScreen() {
  const [segment, setSegment] = useState<"exercises" | "videos">("exercises");
  return (
    <View className="flex-1 bg-background">
      <View className="px-5 pt-2">
        <Choice
          label="Learn"
          value={segment}
          options={[
            { id: "exercises", label: "Exercises" },
            { id: "videos", label: "Videos" },
          ]}
          onChange={setSegment}
        />
      </View>
      {segment === "exercises" ? <LibraryScreen /> : <VideosView />}
    </View>
  );
}
