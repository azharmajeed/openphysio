export type State = "good" | "watch" | "stop";

/** Theme text classes per state (colour means state only, TP-003 section 2). */
export const stateText: Record<State, string> = { good: "text-good", watch: "text-watch", stop: "text-stop" };
