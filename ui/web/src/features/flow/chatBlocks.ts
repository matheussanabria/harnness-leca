// Chat blocks of a flow (EP-21.10): reads the compact JSON the model answers with and turns it into a new `flow@1`
// document. Pure. The model sends only the semantic graph; positions of the nodes that stay are kept and new nodes
// have none (the editor lays the flow out). `merge` never deletes what is not listed in `remove`.
import { newId } from "./ids.ts";
import { isNodeType, NODE_TYPES } from "./nodeTypes.ts";
import type { FlowData, FlowEdge, FlowNode } from "./types.ts";
import { MAX_LABEL } from "./types.ts";

export type FlowBlockMode = "merge" | "replace";
export interface FlowBlock {
  mode: FlowBlockMode;
  body: string;
}

interface PatchNode {
  id: string;
  type?: string;
  label?: string;
}
interface PatchEdge {
  from: string;
  to: string;
  port?: "yes" | "no";
}
export interface FlowPatch {
  nodes: PatchNode[];
  edges: PatchEdge[];
  removeNodes: string[];
  removeEdges: PatchEdge[];
}

export type Parsed = { ok: true; patch: FlowPatch; notes: string[] } | { ok: false; errors: string[] };

const ID = /^[A-Za-z0-9_-]{1,40}$/;
const PORTS: Record<string, "yes" | "no"> = { sim: "yes", yes: "yes", não: "no", nao: "no", no: "no" };

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

function readEdge(raw: unknown, where: string, errors: string[], notes: string[]): PatchEdge | null {
  if (!Array.isArray(raw) || raw.length < 2 || typeof raw[0] !== "string" || typeof raw[1] !== "string") {
    errors.push(`${where}: cada ligação é um par ["de","para"].`);
    return null;
  }
  const edge: PatchEdge = { from: raw[0], to: raw[1] };
  if (typeof raw[2] === "string" && raw[2].trim()) {
    const port = PORTS[raw[2].trim().toLowerCase()];
    if (port) edge.port = port;
    else notes.push(`O rótulo "${raw[2]}" da ligação ${raw[0]} -> ${raw[1]} não é salvo: ligações não têm texto.`);
  }
  return edge;
}

export function parseFlowBlock(body: string): Parsed {
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch (error) {
    return { ok: false, errors: [`O conteúdo do bloco não é JSON válido: ${(error as Error).message}`] };
  }
  if (!isObject(json)) return { ok: false, errors: ['O bloco precisa ser um objeto com "nodes" e "edges".'] };
  const errors: string[] = [];
  const notes: string[] = [];
  const list = (key: string): unknown[] => {
    const value = json[key];
    if (value === undefined) return [];
    if (!Array.isArray(value)) errors.push(`"${key}" precisa ser uma lista.`);
    return Array.isArray(value) ? value : [];
  };

  const nodes: PatchNode[] = [];
  const seen = new Set<string>();
  list("nodes").forEach((raw, index) => {
    if (!isObject(raw) || typeof raw.id !== "string" || !ID.test(raw.id)) {
      errors.push(`Nó ${index + 1}: falta um id válido (letras, números, _ ou -).`);
      return;
    }
    if (seen.has(raw.id)) errors.push(`O id ${raw.id} aparece em mais de um nó.`);
    seen.add(raw.id);
    const node: PatchNode = { id: raw.id };
    if (raw.type !== undefined) {
      if (typeof raw.type === "string" && isNodeType(raw.type)) node.type = raw.type;
      else
        errors.push(
          `Nó ${raw.id}: tipo desconhecido ${JSON.stringify(raw.type)}. Use ${Object.keys(NODE_TYPES).join(", ")}.`,
        );
    }
    if (typeof raw.label === "string") node.label = raw.label.slice(0, MAX_LABEL);
    nodes.push(node);
  });

  const edges = list("edges").map((raw, i) => readEdge(raw, `Ligação ${i + 1}`, errors, notes));
  const removeNodes: string[] = [];
  const removeEdges: PatchEdge[] = [];
  list("remove").forEach((raw, index) => {
    if (typeof raw === "string") removeNodes.push(raw);
    else {
      const edge = readEdge(raw, `Remoção ${index + 1}`, errors, notes);
      if (edge) removeEdges.push(edge);
    }
  });
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    patch: { nodes, edges: edges.filter((e): e is PatchEdge => e !== null), removeNodes, removeEdges },
    notes,
  };
}

const portOf = (edge: FlowEdge): string => edge.fromPort ?? "";

export type Applied = { ok: true; data: FlowData; notes: string[] } | { ok: false; errors: string[] };

function applyPatch(base: FlowData, patch: FlowPatch, mode: FlowBlockMode, notes: string[]): Applied {
  const errors: string[] = [];
  const old = new Map(base.graph.nodes.map((node) => [node.id, node]));
  let nodes: FlowNode[] = mode === "replace" ? [] : [...base.graph.nodes];
  for (const item of patch.nodes) {
    const previous = old.get(item.id);
    const type = item.type ?? previous?.type;
    if (!type) {
      errors.push(`O nó novo ${item.id} precisa de um tipo.`);
      continue;
    }
    // Params and group are not part of the chat format: a node that keeps its id keeps them.
    const next: FlowNode = {
      ...(previous ?? { id: item.id, params: {} }),
      type,
      label: item.label ?? previous?.label ?? "",
    } as FlowNode;
    const at = nodes.findIndex((node) => node.id === item.id);
    if (at === -1) nodes.push(next);
    else nodes[at] = next;
  }

  const removed = new Set(patch.removeNodes);
  for (const id of removed) if (!old.has(id)) notes.push(`Não havia um nó ${id} para apagar.`);
  nodes = nodes.filter((node) => !removed.has(node.id));
  const typeOf = new Map(nodes.map((node) => [node.id, node.type]));

  let edges = mode === "replace" ? [] : base.graph.edges.filter((e) => !removed.has(e.from) && !removed.has(e.to));
  for (const gone of patch.removeEdges) {
    const before = edges.length;
    edges = edges.filter((e) => !(e.from === gone.from && e.to === gone.to && (!gone.port || portOf(e) === gone.port)));
    if (edges.length === before) notes.push(`Não havia a ligação ${gone.from} -> ${gone.to} para apagar.`);
  }
  // A retyped node may have lost the port an old edge used.
  edges = edges.filter((e) => typeOf.get(e.from) === "decision" || !e.fromPort || !["yes", "no"].includes(e.fromPort));

  const taken = new Set(base.graph.edges.map((edge) => edge.id));
  for (const item of patch.edges) {
    const decision = typeOf.get(item.from) === "decision";
    if (decision && !item.port) {
      errors.push(`A ligação ${item.from} -> ${item.to} sai de uma decisão: diga "sim" ou "não" no terceiro item.`);
      continue;
    }
    if (!decision && item.port)
      notes.push(
        `"sim" e "não" só valem saindo de uma decisão: a ligação ${item.from} -> ${item.to} ficou sem caminho.`,
      );
    const port = decision ? item.port : undefined;
    if (edges.some((e) => e.from === item.from && e.to === item.to && portOf(e) === (port ?? ""))) continue;
    const id = newId("e", taken);
    taken.add(id);
    edges.push({ id, from: item.from, to: item.to, ...(port ? { fromPort: port } : {}) });
  }
  if (errors.length) return { ok: false, errors };

  const positions: FlowData["layout"]["positions"] = {};
  for (const node of nodes) {
    const at = base.layout.positions[node.id];
    if (at && old.has(node.id)) positions[node.id] = at;
  }
  return { ok: true, data: { ...base, graph: { nodes, edges }, layout: { ...base.layout, positions } }, notes };
}

/** Applies the blocks of one answer in order; the first problem stops it, so half an answer is never offered. */
export function applyFlowBlocks(current: FlowData, blocks: FlowBlock[]): Applied {
  let data = current;
  const notes: string[] = [];
  for (const block of blocks) {
    const parsed = parseFlowBlock(block.body);
    if (!parsed.ok) return parsed;
    notes.push(...parsed.notes);
    const applied = applyPatch(data, parsed.patch, block.mode, notes);
    if (!applied.ok) return applied;
    data = applied.data;
  }
  return { ok: true, data, notes };
}
