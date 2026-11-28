import type { Stack } from "expo-router";
import type { ComponentProps } from "react";

type Options = NonNullable<ComponentProps<typeof Stack.Screen>["options"]>;

/** Spread into a Stack.Screen for a bottom sheet (D-16: Expo Router formSheet). */
export const sheetOptions = {
  presentation: "formSheet",
  sheetGrabberVisible: true,
  sheetAllowedDetents: [0.4, 0.8],
} satisfies Extract<Options, object>;
