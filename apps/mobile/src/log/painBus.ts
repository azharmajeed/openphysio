/** What the pain sheet tells the player when it closes (the sheet is a separate route, the player stays mounted under it). */
export type PainOutcome = { kind: "switch"; exerciseId: string } | { kind: "stop" };

let listener: ((o: PainOutcome) => void) | null = null;

export const onPainOutcome = (cb: (o: PainOutcome) => void) => {
  listener = cb;
  return () => {
    if (listener === cb) listener = null;
  };
};
export const emitPainOutcome = (o: PainOutcome) => listener?.(o);
