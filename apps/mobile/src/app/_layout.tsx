import "../../global.css";
import { Archivo_400Regular, Archivo_500Medium, Archivo_700Bold } from "@expo-google-fonts/archivo";
import { ArchivoNarrow_600SemiBold, ArchivoNarrow_700Bold } from "@expo-google-fonts/archivo-narrow";
import { useFonts } from "expo-font";
import { PortalHost } from "@rn-primitives/portal";
import { Stack, useRouter } from "expo-router";
import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router/react-navigation";
import { useMigrations } from "drizzle-orm/expo-sqlite/migrator";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Uniwind, useCSSVariable, useUniwind } from "uniwind";
import { db } from "../db";
import { loadForm } from "../lib/store";
import { loadTheme } from "../lib/theme";
import migrations from "../migrations";
import { useSyncOnForeground } from "../sync";
import "../run/task";
import { sheetOptions } from "../components/sheet";

export default function RootLayout() {
  const { success, error } = useMigrations(db, migrations);
  const router = useRouter();
  const navTheme = useNavTheme();
  const [ready, setReady] = useState(false);
  const [fontsLoaded, fontError] = useFonts({ Archivo_400Regular, Archivo_500Medium, Archivo_700Bold, ArchivoNarrow_600SemiBold, ArchivoNarrow_700Bold });
  useSyncOnForeground(ready);

  useEffect(() => {
    if (!success) return;
    // Saved theme is applied before the first screen renders (the spinner shows until then), so no flash.
    void Promise.all([loadForm(), loadTheme()]).then(([r, theme]) => {
      Uniwind.setTheme(theme);
      setReady(true);
      if (!r.exists) router.replace("/welcome");
    });
  }, [success, router]);

  if (error) return <Text style={{ padding: 16 }}>Database error: {error.message}</Text>;
  if (!ready || !(fontsLoaded || fontError))
    return (
      <View style={{ flex: 1, justifyContent: "center" }}>
        <ActivityIndicator />
      </View>
    );
  return (
    <ThemeProvider value={navTheme}>
      <Screens />
      {POSE_SPIKE ? <PoseSpikeEntry /> : null}
      <PortalHost />
    </ThemeProvider>
  );
}

/** Navigation chrome (headers, tab bar) follows the kit's theme colours. */
function useNavTheme() {
  const { theme } = useUniwind();
  const [background, card, text, border, primary, notification] = useCSSVariable([
    "--color-background",
    "--color-card",
    "--color-foreground",
    "--color-border",
    "--color-primary",
    "--color-destructive",
  ]) as string[];
  const base = theme === "dark" ? DarkTheme : DefaultTheme;
  return { ...base, colors: { ...base.colors, background, card, text, border, primary, notification } } as typeof base;
}

// A10 spike builds only (EXPO_PUBLIC_POSE_SPIKE=1 at bundle time): a floating entry to the pose test.
const POSE_SPIKE = process.env.EXPO_PUBLIC_POSE_SPIKE === "1";

function PoseSpikeEntry() {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push("/dev/pose")}
      className="absolute bottom-24 right-4 rounded-full bg-primary px-4 py-3"
    >
      <Text className="font-semibold text-primary-foreground">Pose test</Text>
    </Pressable>
  );
}

function Screens() {
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="settings" options={{ title: "Settings" }} />
      <Stack.Screen name="intake" options={{ title: "Welcome", headerBackVisible: false, gestureEnabled: false }} />
      <Stack.Screen name="welcome/index" options={{ headerShown: false, gestureEnabled: false }} />
      <Stack.Screen name="welcome/hurting" options={{ headerShown: false, gestureEnabled: false }} />
      <Stack.Screen name="edit-profile" options={{ title: "Profile" }} />
      <Stack.Screen name="log" options={{ title: "Log" }} />
      <Stack.Screen name="health" options={{ title: "Band data" }} />
      <Stack.Screen name="checkin" options={{ title: "Next week" }} />
      <Stack.Screen name="session/[id]" options={{ title: "Session" }} />
      <Stack.Screen name="session/pain" options={{ ...sheetOptions, sheetAllowedDetents: [0.8] }} />
      <Stack.Screen name="run/index" options={{ title: "Run" }} />
      <Stack.Screen name="run/[id]" options={{ title: "Run" }} />
      <Stack.Screen name="progress" options={{ title: "Progress" }} />
      <Stack.Screen name="swim" options={{ title: "Swim" }} />
      <Stack.Screen name="scan/index" options={{ title: "Import scan" }} />
      <Stack.Screen name="scan/[id]" options={{ title: "Review scan" }} />
      <Stack.Screen name="channels" options={{ title: "Channels" }} />
      <Stack.Screen name="today-points" options={{ ...sheetOptions }} />
      {__DEV__ && <Stack.Screen name="gallery" options={{ title: "Gallery" }} />}
      {__DEV__ && <Stack.Screen name="gallery-sheet" options={{ ...sheetOptions }} />}
    </Stack>
  );
}
