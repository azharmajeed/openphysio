import { z } from "zod";

// What the mic sheet can fill, by screen. The server registers these by name (POST /api/ai/extract) and checks the
// model's answer against them, so a weak model can only drop a field, never write a bad one. Every field is optional.
const side = z.enum(["left", "right", "both"]);
const note = z.string().max(500);

export const VOICE_SCHEMAS = {
  "set-log": z
    .object({
      reps: z.number().int().min(1).max(500),
      loadKg: z.number().min(0).max(600),
      durationS: z.number().min(1).max(3600),
      rpe: z.number().min(1).max(10),
    })
    .partial(),
  "pain-entry": z.object({ bodyArea: z.string().max(60), side, score: z.number().min(0).max(10), note }).partial(),
  "test-value": z
    .object({ left: z.number().min(0).max(10_000), right: z.number().min(0).max(10_000), single: z.number().min(0).max(10_000) })
    .partial(),
  injury: z.object({ bodyArea: z.string().max(60), side, onset: z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/), note }).partial(),
} as const;

export type VoiceSchemaName = keyof typeof VOICE_SCHEMAS;
export const isVoiceSchemaName = (s: unknown): s is VoiceSchemaName => typeof s === "string" && Object.hasOwn(VOICE_SCHEMAS, s);
