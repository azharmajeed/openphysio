/** Routines (M42) are not built yet; the detail page's "Add to routine" button stays disabled until this is true. */
export const ROUTINES_READY = false;

/** M42 fills this in: put the exercise into the routine being built (and opens its sheet). */
export function addToRoutine(exerciseId: string): void {
  throw new Error(`Routines are not built yet (${exerciseId})`);
}
