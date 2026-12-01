import { getSetting, setSetting } from "@openphysio/core";
import { Uniwind } from "uniwind";
import { db } from "../db";

export const THEMES = ["light", "dark", "system"] as const;
export type ThemeChoice = (typeof THEMES)[number];

/** The saved choice (app_setting `theme`, default system); anything unexpected falls back to system. */
export async function loadTheme(): Promise<ThemeChoice> {
  const t = await getSetting(db, "theme");
  return THEMES.find((x) => x === t) ?? "system";
}

/** Applies the choice live (no restart) and saves it. */
export async function chooseTheme(t: ThemeChoice) {
  Uniwind.setTheme(t);
  await setSetting(db, "theme", t);
}
