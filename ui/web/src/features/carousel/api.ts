// Typed client for the Canvas endpoints of carousel boards (kind "carousel"), with the asset upload used by
// background images. Same shape as the diagram client, built on features/canvas/apiBase.ts. Fetch is injectable.
import { createCanvasHttp, type FetchLike } from "../canvas/apiBase.ts";
import { createProfileHttp, type ProfileApi } from "./profileApi.ts";
import type { CarouselBoard, CarouselData, CarouselSummary } from "./types.ts";

export interface CarouselApi extends ProfileApi {
  list(): Promise<CarouselSummary[]>;
  get(id: string): Promise<CarouselBoard>;
  update(id: string, patch: { rev: number; title?: string; data?: CarouselData }): Promise<CarouselBoard>;
  uploadAsset(id: string, bytes: Blob, name: string): Promise<{ file: string }>;
  assetUrl(id: string, file: string): string;
}

export function createCarouselApi(project: string, fetchImpl?: FetchLike): CarouselApi {
  const { base, query, one, json, send } = createCanvasHttp(project, fetchImpl);
  return {
    ...createProfileHttp(project, fetchImpl),
    async list() {
      const result = await json<{ boards: CarouselSummary[] }>(`${base}?${query}`);
      return result.boards.filter((board) => board.kind === "carousel");
    },
    async get(id) {
      return (await json<{ board: CarouselBoard }>(one(id))).board;
    },
    async update(id, patch) {
      return (await json<{ board: CarouselBoard }>(one(id), send("PUT", patch))).board;
    },
    async uploadAsset(id, bytes, name) {
      const url = `${base}/${encodeURIComponent(id)}/assets?${query}&name=${encodeURIComponent(name)}`;
      const init: RequestInit = {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: bytes,
      };
      const { asset } = await json<{ asset: { hash: string; ext: string } }>(url, init);
      return { file: `${asset.hash}.${asset.ext}` };
    },
    assetUrl(id, file) {
      return `${base}/${encodeURIComponent(id)}/assets/${encodeURIComponent(file)}?${query}`;
    },
  };
}
