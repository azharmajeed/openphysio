import { getExercise } from "@openphysio/catalog";
import { allRecords, type Grade, type Review } from "@openphysio/knowledge";
import { primaryMuscles } from "../components/media";

export type WhySource = { id: string; grade?: Grade; review: Review["state"]; label: string; detail: string };
export type WhyHow = {
  primary: string[];
  secondary: string[];
  purpose?: string;
  cues: string[];
  mistakes: { description: string; fix?: string }[];
  sources: WhySource[];
};

const MAX_CUES = 3;
const MAX_MISTAKES = 2;
const MAX_SOURCES = 4;

const muscleName = (id: string) => allRecords.muscles.find((m) => m.id === id)?.name ?? id.replaceAll("-", " ");

/** "Serner A" + 2014 from a full citation; the full text goes in the chip's sheet. */
const shortLabel = (citation: string, year: number) => `${citation.split(/[,.]/)[0]?.trim() ?? "Source"} ${year}`;

/** Simple "Why and how" content (M41 builds the full page): muscles, purpose, cues, common mistakes, sources. */
export function whyHow(exerciseId: string): WhyHow {
  const muscles = allRecords.exerciseMuscles.filter((m) => m.exerciseId === exerciseId);
  const named = (role: string) => muscles.filter((m) => m.role === role).map((m) => muscleName(m.muscleId));
  const primary = named("primary");
  const cueRecs = allRecords.cues.filter((c) => c.exerciseId === exerciseId).slice(0, MAX_CUES);
  const faults = allRecords.faults.filter((f) => f.exerciseId === exerciseId).slice(0, MAX_MISTAKES);
  const claim = allRecords.claims.find((c) => c.id === `claim-purpose-${exerciseId}`);

  const cited: { sourceId: string; grade?: Grade; review: Review["state"] }[] = [
    ...(claim ? [{ sourceId: claim.sourceId, grade: claim.grade, review: claim.review.state }] : []),
    ...cueRecs.map((c) => ({ sourceId: c.sourceId, review: c.review.state })),
    ...faults.map((f) => ({ sourceId: f.sourceId, review: f.review.state })),
  ];
  const sources = [...new Map(cited.map((c) => [c.sourceId, c])).values()].slice(0, MAX_SOURCES).flatMap((c) => {
    const s = allRecords.sources.find((x) => x.id === c.sourceId);
    return s ? [{ id: s.id, grade: c.grade ?? s.grade, review: c.review, label: shortLabel(s.citation, s.year), detail: s.citation }] : [];
  });

  return {
    primary: primary.length ? primary : primaryMuscles(exerciseId),
    secondary: named("secondary"),
    ...(claim && { purpose: claim.text }),
    cues: cueRecs.length ? cueRecs.map((c) => c.text) : (getExercise(exerciseId)?.cues ?? []).slice(0, MAX_CUES),
    mistakes: faults.map((f) => ({ description: f.description, fix: cueRecs.length ? allRecords.cues.find((c) => c.id === f.cueId)?.text : undefined })),
    sources,
  };
}

type Entry = { refId: string; points: number };
/** Points this workout earned, from today's ledger entries (set rows start with the workout id; completion is keyed by the planned session or the day). */
export function sessionPoints(entries: readonly Entry[], w: { id: string; plannedSessionId?: string | null }, date: string): number {
  return entries
    .filter((e) => e.refId.startsWith(w.id) || (w.plannedSessionId ? e.refId === w.plannedSessionId : e.refId === date))
    .reduce((n, e) => n + e.points, 0);
}
