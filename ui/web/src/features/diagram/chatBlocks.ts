// Chat blocks of the Mermaid diagram (EP-21.05): reads the apply event defensively and turns blocks into new source
// text. Pure: no DOM, no Mermaid. `append` only makes sense for types whose text can simply grow at the end.
import { detectType, headerLine, SUPPORTED_LABELS } from "./detect.ts";
import type { DiagramType } from "./types.ts";

export const CANVAS_APPLY_EVENT = "harness:canvas-apply";
export const CANVAS_STATE_EVENT = "harness:canvas-state";

export type ChatBlockMode = "replace" | "append";

export interface ChatBlock {
  mode: ChatBlockMode;
  body: string;
}

export interface ApplyEvent {
  blocks: ChatBlock[];
  /** What the model said around the blocks, shown next to the before/after. */
  explanation: string;
}

/** Types where new lines can follow the old ones: the others (state, gantt) need the whole text back. */
export const APPEND_TYPES: ReadonlySet<DiagramType> = new Set(["flowchart-v2", "sequence", "classDiagram", "er"]);

/** A malformed block invalidates the whole event: half an answer is never applied. */
export function readApplyEvent(detail: unknown, boardId: string): ApplyEvent | null {
  if (typeof detail !== "object" || detail === null) return null;
  const raw = detail as Record<string, unknown>;
  if (raw.boardId !== boardId || raw.kind !== "diagram" || !Array.isArray(raw.blocks) || raw.blocks.length === 0)
    return null;
  const blocks: ChatBlock[] = [];
  for (const value of raw.blocks) {
    if (typeof value !== "object" || value === null) return null;
    const block = value as Record<string, unknown>;
    if ((block.mode !== "replace" && block.mode !== "append") || typeof block.body !== "string") return null;
    blocks.push({ mode: block.mode, body: block.body });
  }
  return { blocks, explanation: typeof raw.explanation === "string" ? raw.explanation : "" };
}

const normalize = (text: string): string => `${text.replace(/\r\n?/g, "\n").trimEnd()}\n`;

/** Drops the first content line (the header) of a block, keeping everything before and after it. */
function withoutHeader(body: string): string {
  const header = headerLine(body);
  const lines = body.split("\n");
  const at = lines.findIndex((line) => line.trim() === header);
  return at === -1 ? body : lines.filter((_, index) => index !== at).join("\n");
}

export interface AppliedBlocks {
  source: string;
  /** Plain-language notes for the person about what was adjusted on the way. */
  notes: string[];
}

export function applyBlocks(current: string, blocks: ChatBlock[]): AppliedBlocks {
  let source = current;
  const notes: string[] = [];
  for (const block of blocks) {
    const body = normalize(block.body);
    if (block.mode === "replace" || headerLine(source) === "") {
      source = body;
      continue;
    }
    const open = detectType(source);
    const incoming = detectType(body);
    if (open.kind !== "supported" || !APPEND_TYPES.has(open.type)) {
      const label = open.kind === "supported" ? SUPPORTED_LABELS[open.type] : "deste tipo";
      notes.push(`O tipo ${label} não aceita acrescentar linhas: o bloco foi tratado como substituição.`);
      source = body;
    } else if (incoming.kind === "supported" && incoming.type !== open.type) {
      notes.push("O bloco trazia um diagrama de outro tipo: ele substituiu o atual.");
      source = body;
    } else {
      if (incoming.kind === "supported") notes.push("O cabeçalho repetido no bloco foi ignorado.");
      const lines = incoming.kind === "supported" ? withoutHeader(body) : body;
      source = normalize(`${source}${lines}`);
    }
  }
  return { source, notes };
}
