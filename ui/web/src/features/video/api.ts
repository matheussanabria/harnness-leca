// Typed client of the video panel (EP-27.11). Fetch is injectable for tests.
import type { Batch } from "./batch-model.ts";
import type { ClipsDoc } from "./clips-model.ts";
import type { Overview } from "./clips-view.ts";
import type { CheckItem, Step } from "./model.ts";
import type { EngineInfo, GameInfo, ReactionMarker, SuggestRequest } from "./suggest-model.ts";

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;
const defaultFetch: FetchLike = (input, init) => fetch(input, init);

export class VideoApiError extends Error {
  readonly code: string;
  /** Allowed import folders, sent with `outside_roots`. */
  readonly roots?: string[];
  constructor(message: string, code: string, roots?: string[]) {
    super(message);
    this.name = "VideoApiError";
    this.code = code;
    this.roots = roots;
  }
}

export interface VideoState {
  step: Step;
  sources: string[];
  transcribed: boolean;
  wordCount: number;
  /** Length of the recording from the probe (sonda.json); null when not probed. */
  sourceDurationMs?: number | null;
  cuts: { keep: { from: number; to: number }[]; removedMs: number; outputMs: number; sourceDurationMs: number } | null;
  output: string | null;
  approved: boolean;
  check: { status: string; items: CheckItem[]; sha256: string } | null;
  /** Most recent job of this video (EP-28.09): lets a reloaded page resume or show an interrupted one. */
  lastJob: Job | null;
  /** Transcription progress kept on disk after an interruption, in ms. */
  transcriptResume: { doneMs: number; totalMs: number } | null;
  /** Where an imported recording came from (EP-28.08); sha256 is null while it is computed. */
  origin: {
    name: string;
    method: "hardlink" | "copy";
    sizeBytes: number;
    sha256: string | null;
    hashedAt?: string;
  } | null;
}

export interface Job {
  id: string;
  videoId?: string;
  kind?: "render" | "transcribe" | "cuts" | "import" | "clips" | "suggest";
  status: "queued" | "running" | "done" | "error" | "cancelled" | "interrupted";
  step?: string;
  percent: number;
  error?: string;
  code?: string;
  result?: unknown;
  /** True when the job came back to the queue after a server restart (EP-28.09). */
  resumed?: boolean;
}

const base = (project: string) => `/api/project/${encodeURIComponent(project)}`;
const JSON_HEADERS = { "Content-Type": "application/json" };

async function answer<T>(response: Response): Promise<T> {
  const body = (await response.json().catch(() => ({}))) as { error?: string; code?: string; roots?: string[] } & T;
  if (!response.ok)
    throw new VideoApiError(body.error ?? `Falha ${response.status}`, body.code ?? "failed", body.roots);
  return body;
}

/** The server wraps the payload in a key; one place to align it (`clips`, `overview`). */
function unwrap<T>(body: Record<string, unknown>, key: string): T {
  const value = body[key] ?? body.data ?? body;
  return value as T;
}

export function createVideoApi(project: string, fetchImpl: FetchLike = defaultFetch) {
  const post = (path: string, payload: unknown) =>
    fetchImpl(path, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(payload) });
  return {
    list: async () => (await answer<{ videos: string[] }>(await fetchImpl(`${base(project)}/videos`))).videos,
    state: async (id: string) =>
      (await answer<{ state: VideoState }>(await fetchImpl(`${base(project)}/video/${id}/state`))).state,
    words: async (id: string) =>
      answer<{
        language: string;
        words: { text: string; startMs: number; endMs: number }[];
        partial?: boolean;
        transcribedUntilMs?: number;
      }>(await fetchImpl(`${base(project)}/video/${id}/words`)),
    clips: async (id: string) =>
      unwrap<ClipsDoc>(
        await answer<Record<string, unknown>>(await fetchImpl(`${base(project)}/video/${id}/clips`)),
        "clips",
      ),
    saveClips: async (id: string, doc: ClipsDoc) =>
      unwrap<ClipsDoc>(
        await answer<Record<string, unknown>>(
          await fetchImpl(`${base(project)}/video/${id}/clips`, {
            method: "POST",
            headers: JSON_HEADERS,
            body: JSON.stringify(doc),
          }),
        ),
        "clips",
      ),
    overview: async (id: string) =>
      unwrap<Overview>(
        await answer<Record<string, unknown>>(await fetchImpl(`${base(project)}/video/${id}/overview`)),
        "overview",
      ),
    /** Reaction markers of the audio (EP-28.03); an empty list when the server sends none. */
    reactions: async (id: string): Promise<ReactionMarker[]> => {
      const body = unwrap<{ markers?: ReactionMarker[] }>(
        await answer<Record<string, unknown>>(await fetchImpl(`${base(project)}/video/${id}/reactions`)),
        "reactions",
      );
      return Array.isArray(body.markers) ? body.markers : [];
    },
    /** Engines of the suggestion (global, not per project). */
    suggestEngines: async (): Promise<EngineInfo[]> => {
      const body = await answer<{ engines?: EngineInfo[] }>(await fetchImpl("/api/video/suggest/engines"));
      return Array.isArray(body.engines) ? body.engines : [];
    },
    /** Games that have a profile (global); the dialog works without them. */
    suggestGames: async (): Promise<GameInfo[]> => {
      const body = await answer<{ games?: GameInfo[] }>(await fetchImpl("/api/video/suggest/games"));
      return Array.isArray(body.games) ? body.games : [];
    },
    suggest: async (id: string, request: SuggestRequest) =>
      (await answer<{ job: Job }>(await post(`${base(project)}/video/${id}/suggest`, request))).job,
    fixWords: async (id: string, changes: { index: number; text: string }[]) =>
      answer<{ changed: number }>(await post(`${base(project)}/video/${id}/words`, { changes })),
    startJob: async (id: string, payload: Record<string, unknown>) =>
      (await answer<{ job: Job }>(await post(`${base(project)}/video/${id}/jobs`, payload))).job,
    render: async (id: string, payload: Record<string, unknown>) =>
      (await answer<{ job: Job }>(await post(`${base(project)}/video/${id}/render`, payload))).job,
    importFile: async (id: string, path: string, name?: string) =>
      answer<{ job: Job; sizeBytes: number }>(
        await post(`${base(project)}/video/${id}/import`, name ? { path, name } : { path }),
      ),
    job: async (id: string) => (await answer<{ job: Job }>(await fetchImpl(`${base(project)}/video-jobs/${id}`))).job,
    cancel: async (id: string) =>
      answer<{ cancelled: boolean }>(
        await fetchImpl(`${base(project)}/video-jobs/${id}`, { method: "DELETE", headers: JSON_HEADERS }),
      ),
    retry: async (id: string) =>
      (await answer<{ job: Job }>(await post(`${base(project)}/video-jobs/${id}/retry`, {}))).job,
    /** Approving the list starts the batch (EP-28.05); `rev` is the revision of the list the person approved. */
    startBatch: async (id: string, rev: number) =>
      answer<{ job: Job; batch: Batch }>(await post(`${base(project)}/video/${id}/clips/render`, { rev })),
    batch: async (id: string) =>
      (await answer<{ batch: Batch | null }>(await fetchImpl(`${base(project)}/video/${id}/clips/batch`))).batch,
    /** Runs the clips in error or cancelled again (all of them, or only `clipIds`). */
    retryBatch: async (id: string, clipIds?: string[]) =>
      answer<{ job: Job; batch: Batch }>(
        await post(`${base(project)}/video/${id}/clips/batch/retry`, clipIds ? { clipIds } : {}),
      ),
    approve: async (id: string, output: string) =>
      answer<{ approvedBy: string }>(await post(`${base(project)}/video/${id}/approve`, { output, watched: true })),
    fileUrl: (id: string, name: string) => `${base(project)}/video/${id}/output/${name}`,
    sourceUrl: (id: string, name: string) => `${base(project)}/video/${id}/source/${encodeURIComponent(name)}`,
    uploadUrl: (id: string, name: string) => `${base(project)}/video/${id}/upload?name=${encodeURIComponent(name)}`,
  };
}

export type VideoApi = ReturnType<typeof createVideoApi>;

/** Upload with progress (fetch cannot report it). Rejects with the server's message. */
export function uploadFile(
  url: string,
  file: File,
  onProgress: (percent: number) => void,
): { promise: Promise<void>; abort: () => void } {
  const xhr = new XMLHttpRequest();
  const promise = new Promise<void>((resolve, reject) => {
    xhr.open("POST", url);
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.upload.onprogress = (event) =>
      event.lengthComputable && onProgress(Math.round((event.loaded / event.total) * 100));
    xhr.onload = () => {
      if (xhr.status < 300) return resolve();
      const body = (() => {
        try {
          return JSON.parse(xhr.responseText) as { error?: string; code?: string };
        } catch {
          return {};
        }
      })();
      reject(new VideoApiError(body.error ?? `Falha ${xhr.status}`, body.code ?? "upload_failed"));
    };
    xhr.onerror = () => reject(new VideoApiError("Falha de rede ao enviar o arquivo.", "network"));
    xhr.onabort = () => reject(new VideoApiError("Envio cancelado.", "cancelled"));
    xhr.send(file);
  });
  return { promise, abort: () => xhr.abort() };
}
