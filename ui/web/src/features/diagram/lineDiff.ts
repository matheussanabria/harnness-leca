// Line diff for the before/after review of a chat change (EP-21.05). Pure. Myers' O(ND) algorithm: the cost follows the
// number of differences, not the size of the diagram, so a few edits spread over a big file stay cheap. The common start
// and end are trimmed first. Past MAX_EDITS the middle is shown as one removal block followed by one addition block,
// which is still a correct diff, only less fine-grained.
export type DiffOp = "same" | "add" | "del";

export interface DiffRow {
  op: DiffOp;
  text: string;
  /** 1-based line number in the old text (absent for additions) and in the new one (absent for removals). */
  before?: number;
  after?: number;
}

export interface DiffResult {
  rows: DiffRow[];
  added: number;
  removed: number;
}

/** Most differences computed exactly (memory grows with its square). */
export const MAX_EDITS = 2000;

type Op = { op: DiffOp; text: string };

const split = (text: string): string[] => {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  if (lines.at(-1) === "") lines.pop();
  return lines;
};

/** Myers shortest edit script, or null when it needs more than MAX_EDITS edits. */
function myers(a: string[], b: string[]): Op[] | null {
  const n = a.length;
  const m = b.length;
  const max = Math.min(n + m, MAX_EDITS);
  const off = max + 1;
  const v = new Int32Array(2 * max + 3);
  // trace[d] is the frontier before round d, for k in [-d-1, d+1] (local index k + d + 1).
  const trace: Int32Array[] = [];
  let found = -1;
  for (let d = 0; d <= max && found < 0; d += 1) {
    trace.push(v.slice(off - d - 1, off + d + 2));
    for (let k = -d; k <= d; k += 2) {
      const down = k === -d || (k !== d && (v[off + k - 1] as number) < (v[off + k + 1] as number));
      let x = down ? (v[off + k + 1] as number) : (v[off + k - 1] as number) + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) {
        x += 1;
        y += 1;
      }
      v[off + k] = x;
      if (x >= n && y >= m) {
        found = d;
        break;
      }
    }
  }
  if (found < 0) return null;
  const ops: Op[] = [];
  let x = n;
  let y = m;
  for (let d = found; d > 0; d -= 1) {
    const prev = trace[d] as Int32Array;
    const k = x - y;
    const down = k === -d || (k !== d && (prev[k - 1 + d + 1] as number) < (prev[k + 1 + d + 1] as number));
    const prevK = down ? k + 1 : k - 1;
    const prevX = prev[prevK + d + 1] as number;
    const prevY = prevX - prevK;
    while (x > prevX && y > prevY) {
      x -= 1;
      y -= 1;
      ops.push({ op: "same", text: a[x] as string });
    }
    if (down) ops.push({ op: "add", text: b[prevY] as string });
    else ops.push({ op: "del", text: a[prevX] as string });
    x = prevX;
    y = prevY;
  }
  while (x > 0 && y > 0) {
    x -= 1;
    y -= 1;
    ops.push({ op: "same", text: a[x] as string });
  }
  return ops.reverse();
}

function middleOps(a: string[], b: string[]): Op[] {
  return (
    myers(a, b) ?? [
      ...a.map((text) => ({ op: "del" as const, text })),
      ...b.map((text) => ({ op: "add" as const, text })),
    ]
  );
}

export function lineDiff(before: string, after: string): DiffResult {
  const a = split(before);
  const b = split(after);
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head += 1;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail])
    tail += 1;
  const ops: Op[] = [
    ...a.slice(0, head).map((text) => ({ op: "same" as const, text })),
    ...middleOps(a.slice(head, a.length - tail), b.slice(head, b.length - tail)),
    ...a.slice(a.length - tail).map((text) => ({ op: "same" as const, text })),
  ];
  let oldNo = 0;
  let newNo = 0;
  const rows = ops.map(({ op, text }): DiffRow => {
    if (op !== "add") oldNo += 1;
    if (op !== "del") newNo += 1;
    return { op, text, ...(op !== "add" ? { before: oldNo } : {}), ...(op !== "del" ? { after: newNo } : {}) };
  });
  return { rows, added: rows.filter((r) => r.op === "add").length, removed: rows.filter((r) => r.op === "del").length };
}
