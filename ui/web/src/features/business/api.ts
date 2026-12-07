// Typed client of the location engine API (EP-38.08). Fetch is injectable for tests.
import type { Place, Scan } from "./model.ts";

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;
const defaultFetch: FetchLike = (input, init) => fetch(input, init);

export class BusinessApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly body: Record<string, unknown>;
  constructor(message: string, status: number, code: string, body: Record<string, unknown>) {
    super(message);
    this.name = "BusinessApiError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

export interface Estimate {
  requests: number;
  costUsd: number;
  license: { name: string; attribution?: string };
}
export interface Suggestion {
  id: string;
  score: number;
  status: string;
  decidedBy: string | null;
  evidence: { distanceM: number; nameSimilarity: number; samePhone: boolean; sameWebsite: boolean };
  a: { id: string; name: string; address: string | null };
  b: { id: string; name: string; address: string | null };
}
export interface Source {
  provider: string;
  externalId: string;
  fetchedAt: number;
  expired: boolean;
  record: { provenance?: { source?: string; license?: string; method?: string; attribution?: string | null } };
}
export interface PlaceDetail extends Place {
  sources: Source[];
}

async function call<T>(path: string, init: RequestInit | undefined, fetchImpl: FetchLike): Promise<T> {
  const response = await fetchImpl(path, init);
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok)
    throw new BusinessApiError(
      String(body.error ?? "Falha na requisição."),
      response.status,
      String(body.code ?? "error"),
      body,
    );
  return body as T;
}
const post = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

export interface Demographics {
  available: boolean;
  reason?: string;
  source?: string;
  sectors?: number;
  pessoas?: number;
  domicilios?: number;
  densityKm2?: number;
  municipios?: { name: string; pessoas: number }[];
  bairros?: { name: string; municipality: string; pessoas: number }[];
}
export const fetchDemographics = (id: string, f: FetchLike = defaultFetch) =>
  call<Demographics>(`/api/business/scans/${id}/demographics`, undefined, f);

export const fetchCategories = (f: FetchLike = defaultFetch) =>
  call<{ categories: { id: string; label: string }[]; providers: { id: string; label: string }[] }>(
    "/api/business/categories",
    undefined,
    f,
  );
export const fetchEstimate = (req: unknown, f: FetchLike = defaultFetch) =>
  call<Estimate>("/api/business/scans/estimate", post(req), f);
export const startScan = (req: unknown, f: FetchLike = defaultFetch) => call<Scan>("/api/business/scans", post(req), f);
export const fetchScan = (id: string, f: FetchLike = defaultFetch) =>
  call<{ scan: Scan; places: Place[] }>(`/api/business/scans/${id}`, undefined, f);
export const cancelScan = (id: string, f: FetchLike = defaultFetch) =>
  call<Scan>(`/api/business/scans/${id}/cancel`, post({}), f);
export const fetchPlace = (id: string, f: FetchLike = defaultFetch) =>
  call<PlaceDetail>(`/api/business/establishments/${id}`, undefined, f);
export const fetchDuplicates = (status: string, f: FetchLike = defaultFetch) =>
  call<{ duplicates: Suggestion[] }>(`/api/business/duplicates?status=${status}`, undefined, f);
export const decideDuplicate = (id: string, decision: "merge" | "reject" | "undo", f: FetchLike = defaultFetch) =>
  call<{ ok: boolean }>(`/api/business/duplicates/${id}/decision`, post({ decision }), f);
