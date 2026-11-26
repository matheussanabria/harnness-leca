// Node type catalog as data: a new type is a new entry here, with no UI code. Ports are names; an edge that omits a
// port uses the first one of the type. `note` has no ports, so it can never be connected.
export interface NodeTypeSpec {
  label: string;
  /** FontAwesome class (the project bans emojis). */
  icon: string;
  /** Hex color of the node accent. */
  color: string;
  inputs: readonly string[];
  outputs: readonly string[];
}

export const NODE_TYPES: Readonly<Record<string, NodeTypeSpec>> = Object.freeze({
  start: { label: "Início", icon: "fa-solid fa-play", color: "#2f9e44", inputs: [], outputs: ["out"] },
  end: { label: "Fim", icon: "fa-solid fa-flag-checkered", color: "#c92a2a", inputs: ["in"], outputs: [] },
  step: { label: "Passo", icon: "fa-regular fa-square", color: "#1971c2", inputs: ["in"], outputs: ["out"] },
  decision: {
    label: "Decisão",
    icon: "fa-solid fa-code-branch",
    color: "#e8590c",
    inputs: ["in"],
    outputs: ["yes", "no"],
  },
  agent: { label: "Agente", icon: "fa-solid fa-robot", color: "#7048e8", inputs: ["in"], outputs: ["out"] },
  tool: {
    label: "Ferramenta",
    icon: "fa-solid fa-screwdriver-wrench",
    color: "#0b7285",
    inputs: ["in"],
    outputs: ["out"],
  },
  note: { label: "Nota", icon: "fa-regular fa-note-sticky", color: "#868e96", inputs: [], outputs: [] },
});

export const isNodeType = (type: string): boolean => Object.hasOwn(NODE_TYPES, type);

/** Port actually used by an edge end: the named one, or the first of the type; `null` when the type has none. */
export function resolvePort(type: string, side: "from" | "to", port?: string): string | null {
  const spec = NODE_TYPES[type];
  if (!spec) return null;
  const ports = side === "from" ? spec.outputs : spec.inputs;
  if (port === undefined) return ports[0] ?? null;
  return ports.includes(port) ? port : null;
}

/** Rendered node size in layout units; the editor and the SVG export share it so both draw the same graph. */
export const NODE_SIZE = Object.freeze({ width: 150, height: 56 });

/** Vertical position of a port as a fraction of the node height: single ports sit in the middle. */
export const portFraction = (index: number, count: number): number => (index + 1) / (count + 1);
