// Typed client for the Canvas endpoints of flow boards (kind "flow"). Same shape as the diagram client.
import { createCanvasHttp, type FetchLike } from "../canvas/apiBase.ts";
import type { DiagramBoard, DiagramSummary } from "../diagram/types.ts";
import type { FlowData } from "./types.ts";

export interface FlowApi {
  list(): Promise<DiagramSummary[]>;
  create(title: string, data: FlowData): Promise<DiagramBoard>;
  get(id: string): Promise<DiagramBoard>;
  update(id: string, patch: { rev: number; title?: string; data?: FlowData }): Promise<DiagramBoard>;
}

export function createFlowApi(project: string, fetchImpl?: FetchLike): FlowApi {
  const { base, query, one, json, send } = createCanvasHttp(project, fetchImpl);
  return {
    async list() {
      const result = await json<{ boards: DiagramSummary[] }>(`${base}?${query}`);
      return result.boards.filter((board) => board.kind === "flow");
    },
    async create(title, data) {
      return (await json<{ board: DiagramBoard }>(`${base}?${query}`, send("POST", { kind: "flow", title, data })))
        .board;
    },
    async get(id) {
      return (await json<{ board: DiagramBoard }>(one(id))).board;
    },
    async update(id, patch) {
      return (await json<{ board: DiagramBoard }>(one(id), send("PUT", patch))).board;
    },
  };
}
