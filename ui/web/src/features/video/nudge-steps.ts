// Steps of the fine adjustment of a clip edge (EP-37.01): one list drives the buttons, their names and the tests.
import type { Edge } from "./clips-model.ts";

/** Seconds a button moves an edge: negative goes back, positive goes forward. */
export const NUDGE_SECONDS: readonly number[] = [-10, -5, -1, 1, 5, 10];

const EDGE_NAME: Record<Edge, string> = { start: "Início", end: "Fim" };

/** Short text of a button: "−10 s", "+5 s". */
export function stepText(seconds: number): string {
  return `${seconds < 0 ? "−" : "+"}${Math.abs(seconds)} s`;
}

/** Accessible name of a button: says the edge, the amount and the direction ("Início 5 segundos antes"). */
export function stepName(edge: Edge, seconds: number): string {
  const amount = Math.abs(seconds);
  return `${EDGE_NAME[edge]} ${amount} ${amount === 1 ? "segundo" : "segundos"} ${seconds < 0 ? "antes" : "depois"}`;
}
