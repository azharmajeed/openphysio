export type DoseUnit = "reps" | "seconds" | "meters" | "minutes";
export type Dose = { sets: number; amount: number; unit: DoseUnit; restSec?: number };

/** `3 × 10`, `3 × 30 s`, `20 min`, `2 × 400 m`. One set drops the multiplier only for minutes. */
export function formatDose({ sets, amount, unit }: Dose): string {
  const suffix = { reps: "", seconds: " s", meters: " m", minutes: " min" }[unit];
  return unit === "minutes" && sets <= 1 ? `${amount} min` : `${sets} × ${amount}${suffix}`;
}

export const formatRest = (restSec?: number) => (restSec ? `Rest ${restSec} s` : "");
