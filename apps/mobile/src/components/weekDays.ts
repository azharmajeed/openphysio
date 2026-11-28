import { addDays } from "../lib/plan";

export type DaySession = { date: string; type: string; status: string };
export type Day = { date: string; label: string; isToday: boolean; sessions: DaySession[] };

/** Seven days from `start` (yyyy-mm-dd), each with its sessions and a weekday letter. */
export function buildWeek(start: string, today: string, sessions: DaySession[]): Day[] {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    const label = new Date(`${date}T12:00:00`).toLocaleDateString("en", { weekday: "narrow" });
    return { date, label, isToday: date === today, sessions: sessions.filter((s) => s.date === date) };
  });
}
