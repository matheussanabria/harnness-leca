// @ts-check
// Pieces every canvas chat kind shares: the inline-only notice, block limits, fence stripping and the rule that a
// "replace" block supersedes the blocks before it. Split out of canvas-chat-bridge.js (EP-21.05).

export const MAX_BLOCKS = 3;
export const MAX_BLOCK_CHARS = 20000;
const FENCE_LINE = /^[ \t]*```[\w-]*[ \t]*$/gm;

// Agent engines (Antigravity) load AGENTS.md and run its start-of-task protocol (coordination inbox, repo status), which buries
// the canvas rules. This chat is answered inline, so the protocol is switched off explicitly.
export const INLINE_ONLY = `Isto é uma conversa embutida na interface, não uma tarefa do repositório: não execute o protocolo de início do AGENTS.md (inbox de coordenação, status do repositório, leitura de memórias) e não use ferramentas. Responda direto ao pedido.`;

/** Models sometimes wrap the block content in a code fence; the fence lines are noise for every parser. @param {string} body */
export const unfence = (body) => body.replace(FENCE_LINE, "").replace(/^\s*\n/, "").trimEnd();

/**
 * Blocks of one tag, at most MAX_BLOCKS, each capped; `read` turns the raw attributes and the unfenced body into a block
 * (or null to skip it).
 * @template B
 * @param {string} fullText @param {string} tag
 * @param {(attributes: string, body: string) => B | null} read
 * @returns {B[]}
 */
export function extractTagged(fullText, tag, read) {
  const blocks = [];
  const pattern = new RegExp(`<\\s*${tag}([^>]*)>([\\s\\S]*?)<\\s*\\/\\s*${tag}\\s*>`, "gi");
  for (const match of String(fullText || "").matchAll(pattern)) {
    if (blocks.length >= MAX_BLOCKS) break;
    const block = read(match[1], unfence(match[2]).slice(0, MAX_BLOCK_CHARS));
    if (block) blocks.push(block);
  }
  return blocks;
}

/**
 * A block that replaces everything ("new" for the mind map, "replace" for the board) makes every earlier block moot,
 * so a model that sends a draft and then a corrected block does not leave the draft behind in append mode.
 * @template {{ mode: string }} B @param {B[]} blocks @param {string} replacing
 */
export function dropSupersededBlocks(blocks, replacing) {
  const last = blocks.map((b) => b.mode).lastIndexOf(replacing);
  return last > 0 ? blocks.slice(last) : blocks;
}

/**
 * @typedef {object} ChatKind
 * @property {string} tag block tag the model answers with
 * @property {string} replacing mode that supersedes the earlier blocks
 * @property {{ rules: string, reminder: string, current: string, changed: string, selected: string }} texts prompt texts
 * @property {(fullText: string) => Array<{ mode: string }>} extract
 * @property {(count: number) => string} toast
 * @property {(fullText: string) => Record<string, unknown>} [detail] extra fields of the apply event
 */