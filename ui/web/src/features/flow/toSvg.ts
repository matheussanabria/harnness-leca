// SVG of a flow built from the model (not from the DOM), so the export works without a mounted editor and is
// testable in Node. Same geometry as the editor: node size and port positions come from nodeTypes.ts.
// Only a viewBox is emitted: `standaloneSvg` (features/diagram/svg.ts) adds the pixel size, and a second height
// attribute would make the XML invalid and break the PNG.
import { NODE_SIZE, NODE_TYPES, portFraction, resolvePort } from "./nodeTypes.ts";
import type { FlowData, FlowNode } from "./types.ts";

const PAD = 32;
const LABEL_MAX = 22;

const escapeXml = (text: string): string =>
  text.replace(
    /[&<>"']/g,
    (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[ch] as string,
  );

const clip = (text: string): string => (text.length > LABEL_MAX ? `${text.slice(0, LABEL_MAX - 1)}…` : text);

function portPoint(doc: FlowData, node: FlowNode, side: "from" | "to", port?: string) {
  const at = doc.layout.positions[node.id] ?? { x: 0, y: 0 };
  const ports = NODE_TYPES[node.type]?.[side === "from" ? "outputs" : "inputs"] ?? [];
  const name = resolvePort(node.type, side, port);
  const index = Math.max(0, name === null ? 0 : ports.indexOf(name));
  return {
    x: at.x + (side === "from" ? NODE_SIZE.width : 0),
    y: at.y + NODE_SIZE.height * portFraction(index, ports.length || 1),
  };
}

export type FlowMark = "add" | "change";
export interface FlowMarks {
  nodes: Readonly<Record<string, FlowMark>>;
  /** Ids of the edges that are new. */
  edges: ReadonlySet<string>;
}

export interface FlowSvgOptions {
  dark: boolean;
  /** Highlights of a chat change under review (EP-21.10); an export never passes them. */
  marks?: FlowMarks;
}

const MARK_COLOR: Record<FlowMark, string> = { add: "#34d399", change: "#fbbf24" };

export function flowToSvg(doc: FlowData, options: FlowSvgOptions): string {
  const ink = options.dark ? "#e2e8f0" : "#0f172a";
  const mute = options.dark ? "#94a3b8" : "#64748b";
  const card = options.dark ? "#111827" : "#ffffff";
  const xs = doc.graph.nodes.map((node) => doc.layout.positions[node.id]?.x ?? 0);
  const ys = doc.graph.nodes.map((node) => doc.layout.positions[node.id]?.y ?? 0);
  const minX = Math.min(0, ...xs) - PAD;
  const minY = Math.min(0, ...ys) - PAD;
  const width = Math.max(0, ...xs) + NODE_SIZE.width + PAD - minX;
  const height = Math.max(0, ...ys) + NODE_SIZE.height + PAD - minY;
  const byId = new Map(doc.graph.nodes.map((node) => [node.id, node]));

  const edges = doc.graph.edges.flatMap((edge) => {
    const from = byId.get(edge.from);
    const to = byId.get(edge.to);
    if (!from || !to) return [];
    const a = portPoint(doc, from, "from", edge.fromPort);
    const b = portPoint(doc, to, "to", edge.toPort);
    const added = options.marks?.edges.has(edge.id);
    const pen = added
      ? `stroke="${MARK_COLOR.add}" stroke-width="3" data-mark="add"`
      : `stroke="${mute}" stroke-width="2"`;
    return [`<path d="M${a.x},${a.y} C${a.x + 60},${a.y} ${b.x - 60},${b.y} ${b.x},${b.y}" fill="none" ${pen}/>`];
  });

  const nodes = doc.graph.nodes.map((node) => {
    const at = doc.layout.positions[node.id] ?? { x: 0, y: 0 };
    const spec = NODE_TYPES[node.type];
    const color = spec?.color ?? mute;
    const title = escapeXml(clip(node.label || spec?.label || node.type));
    const group = node.group
      ? `<text x="${at.x + 10}" y="${at.y - 6}" font-size="10" fill="${mute}">${escapeXml(clip(node.group))}</text>`
      : "";
    const mark = options.marks?.nodes[node.id];
    const frame = mark
      ? `stroke="${MARK_COLOR[mark]}" stroke-width="3" data-mark="${mark}"`
      : `stroke="${color}" stroke-width="1.5"`;
    return (
      `<g>${group}<rect x="${at.x}" y="${at.y}" width="${NODE_SIZE.width}" height="${NODE_SIZE.height}" rx="8" fill="${card}" ${frame}/>` +
      `<rect x="${at.x}" y="${at.y}" width="5" height="${NODE_SIZE.height}" rx="2" fill="${color}"/>` +
      `<text x="${at.x + 16}" y="${at.y + 25}" font-size="13" font-weight="600" fill="${ink}">${title}</text>` +
      `<text x="${at.x + 16}" y="${at.y + 43}" font-size="10" fill="${mute}">${escapeXml(spec?.label ?? node.type)}</text></g>`
    );
  });

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${width} ${height}" font-family="system-ui, sans-serif">` +
    `${edges.join("")}${nodes.join("")}</svg>`
  );
}
