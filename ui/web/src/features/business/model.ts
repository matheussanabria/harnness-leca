// Pure rules of the location engine screen (EP-38.08): scan states, the map projection, form checks and wording.
// No I/O here, so node:test can import it directly.

export interface Area {
  lat: number;
  lon: number;
  radiusM: number;
  name: string;
}
export interface Scan {
  id: string;
  status: string;
  segment: string;
  provider: string;
  counts: { found?: number; saved?: number; newPlaces?: number; skipped?: number; pages?: number };
  costUsd: number;
  requests: number;
  code: string | null;
  error: string | null;
  area: Area;
}
export interface Place {
  id: string;
  name: string;
  address: string | null;
  category: string | null;
  phone: string | null;
  website: string | null;
  lat: number;
  lon: number;
}
export interface CategoryCount {
  id: string;
  label: string;
  count: number;
}

/** The catalog id of a place; anything the catalog does not know falls under "other". */
export function categoryOf(place: Place, catalog: { id: string }[]): string {
  return place.category && catalog.some((c) => c.id === place.category) ? place.category : "other";
}

/** Counts places per category, largest first, with the catalog labels. */
export function countByCategory(places: Place[], catalog: { id: string; label: string }[]): CategoryCount[] {
  const counts = new Map<string, number>();
  for (const p of places) counts.set(categoryOf(p, catalog), (counts.get(categoryOf(p, catalog)) ?? 0) + 1);
  const labels = new Map(catalog.map((c) => [c.id, c.label]));
  return [...counts]
    .map(([id, count]) => ({ id, label: labels.get(id) ?? "Outros", count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export interface MapPoint {
  id: string;
  x: number;
  y: number;
}

const CREDITS: Record<string, string> = {
  overpass: "© OpenStreetMap contributors (ODbL)",
  overture: "Overture Maps Foundation (CDLA-Permissive-2.0)",
};
/** Attribution of the source of a scan. */
export const sourceCredit = (provider: string): string => CREDITS[provider] ?? provider;

const FINAL = new Set(["completed", "partially_completed", "failed", "cancelled"]);
const LABELS: Record<string, string> = {
  pending: "Na fila",
  running: "Buscando",
  completed: "Concluído",
  partially_completed: "Concluído em parte",
  failed: "Falhou",
  cancelled: "Cancelado",
};
const CODES: Record<string, string> = {
  cap_reached: "Um teto de resultados, consultas ou custo foi atingido.",
  interrupted: "A busca foi interrompida porque o servidor reiniciou.",
  rate_limited: "A fonte limitou as consultas. Tente de novo mais tarde.",
  unavailable: "A fonte está fora do ar no momento.",
  timeout: "A fonte demorou demais para responder.",
};

export const isFinal = (status: string): boolean => FINAL.has(status);
export const statusLabel = (status: string): string => LABELS[status] ?? status;

/** Why a scan is not fully complete, in plain words; null when nothing needs saying. */
export function coverageNotice(scan: Scan): string | null {
  if (scan.status === "failed") return (scan.code && CODES[scan.code]) || "A busca falhou.";
  if (scan.status === "partially_completed") return (scan.code && CODES[scan.code]) || "A cobertura é parcial.";
  return null;
}

/** Absence is unknown, never "no". */
export const orUnknown = (value: string | null | undefined): string => (value?.trim() ? value : "desconhecido");

/** Meters east and north of the center, flat-earth approximation: fine for a radius of a few kilometers. */
function offsetM(area: Area, lat: number, lon: number): { east: number; north: number } {
  const east = (lon - area.lon) * Math.cos((area.lat * Math.PI) / 180) * 111320;
  const north = (lat - area.lat) * 110540;
  return { east, north };
}

/** Projects places into an SVG box so the search circle always fits. y grows downward. */
export function projectPoints(places: Place[], area: Area, size = { width: 400, height: 340, pad: 24 }): MapPoint[] {
  const scale = (Math.min(size.width, size.height) / 2 - size.pad) / Math.max(1, area.radiusM);
  return places.map((p) => {
    const { east, north } = offsetM(area, p.lat, p.lon);
    return { id: p.id, x: size.width / 2 + east * scale, y: size.height / 2 - north * scale };
  });
}

export const circleRadiusPx = (size = { width: 400, height: 340, pad: 24 }): number =>
  Math.min(size.width, size.height) / 2 - size.pad;

export interface FormValues {
  lat: string;
  lon: string;
  radiusM: string;
}

/** Accepts comma decimals ("-22,7253"). Returns the parsed request or the problems in plain words. */
export function parseForm(
  v: FormValues,
): { ok: true; value: { lat: number; lon: number; radiusM: number } } | { ok: false; problems: string[] } {
  const num = (text: string) => Number(text.trim().replace(",", "."));
  const lat = num(v.lat);
  const lon = num(v.lon);
  const radiusM = num(v.radiusM);
  const problems: string[] = [];
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) problems.push("Latitude deve ficar entre -90 e 90.");
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) problems.push("Longitude deve ficar entre -180 e 180.");
  if (!Number.isFinite(radiusM) || radiusM < 100 || radiusM > 10000)
    problems.push("O raio deve ficar entre 100 e 10000 metros.");
  return problems.length ? { ok: false, problems } : { ok: true, value: { lat, lon, radiusM } };
}
