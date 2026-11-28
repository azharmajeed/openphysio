import { plural } from "../lib/plan";

/** A past day that still has a planned (never done) session. */
export const isMissed = (date: string, today: string, sessions: { status: string }[]) => date < today && sessions.some((s) => s.status === "planned");

/** "3 changes to your goals" for the collapsed warnings row. */
export const changesLabel = (n: number) => `${plural(n, "change")} to your goals`;

/** "Monday, 24 Nov" heading for the selected day. */
export const dayHeading = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" });
