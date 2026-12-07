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

/** One coordinate in the map box (the radius of `area` fits the box). y grows downward. */
export function projectPoint(
  lat: number,
  lon: number,
  area: Area,
  size = { width: 400, height: 340, pad: 24 },
): { x: number; y: number } {
  const scale = (Math.min(size.width, size.height) / 2 - size.pad) / Math.max(1, area.radiusM);
  const { east, north } = offsetM(area, lat, lon);
  return { x: size.width / 2 + east * scale, y: size.height / 2 - north * scale };
}

/** Projects places into an SVG box so the search circle always fits. y grows downward. */
export function projectPoints(places: Place[], area: Area, size = { width: 400, height: 340, pad: 24 }): MapPoint[] {
  return places.map((p) => ({ id: p.id, ...projectPoint(p.lat, p.lon, area, size) }));
}

export const circleRadiusPx = (size = { width: 400, height: 340, pad: 24 }): number =>
  Math.min(size.width, size.height) / 2 - size.pad;

export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 16;
export const clampZoom = (zoom: number): number => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

/** What the map box shows: the search center at zoom 1; a smaller radius (closer) when zoomed in or moved. */
export function viewArea(area: Area, zoom: number, center: { lat: number; lon: number }): Area {
  return { ...area, lat: center.lat, lon: center.lon, radiusM: area.radiusM / clampZoom(zoom) };
}

/** The search circle as drawn in the box of a view: center and radius in box units. */
export function circleOnView(area: Area, view: Area): { cx: number; cy: number; r: number } {
  const c = projectPoint(area.lat, area.lon, view);
  return { cx: c.x, cy: c.y, r: (circleRadiusPx() * area.radiusM) / view.radiusM };
}

/** New view center after dragging the map by dx, dy box units (the map follows the pointer). */
export function panCenter(view: Area, dx: number, dy: number): { lat: number; lon: number } {
  const scale = circleRadiusPx() / Math.max(1, view.radiusM);
  const lat = view.lat + dy / scale / 110540;
  const lon = view.lon - dx / scale / (111320 * Math.cos((view.lat * Math.PI) / 180));
  return { lat, lon };
}

/** Whether a coordinate is visible in the box of a view, with a margin in box units. */
export function inView(lat: number, lon: number, view: Area, margin = 12): boolean {
  const { x, y } = projectPoint(lat, lon, view);
  return x >= margin && x <= 400 - margin && y >= margin && y <= 340 - margin;
}

export interface Tile {
  key: string;
  url: string;
  /** Position and size as a percentage of the map box. */
  left: number;
  top: number;
  width: number;
  height: number;
}

const TILE_PX = 256;
const EARTH_M = 40075016.686;
const MAP_BOX = { width: 400, height: 340, pad: 24 };

/**
 * Street map tiles (web mercator) laid under the pins. The zoom is the first one whose tiles are drawn at most at
 * their own size, so the circle of the search keeps the same scale as the pins (both are metric around the center).
 */
export function tilesFor(area: Area, size = MAP_BOX, base = "/api/business/tiles"): Tile[] {
  const rad = (d: number) => (d * Math.PI) / 180;
  const scale = (Math.min(size.width, size.height) / 2 - size.pad) / Math.max(1, area.radiusM);
  const cos = Math.cos(rad(area.lat));
  const z = Math.min(19, Math.max(0, Math.ceil(Math.log2((scale * EARTH_M * cos) / TILE_PX))));
  const n = 2 ** z;
  const world = TILE_PX * n;
  const factor = (scale * EARTH_M * cos) / world;
  const wx = ((area.lon + 180) / 360) * world;
  const wy = ((1 - Math.log(Math.tan(rad(area.lat)) + 1 / Math.cos(rad(area.lat))) / Math.PI) / 2) * world;
  const halfW = size.width / 2 / factor;
  const halfH = size.height / 2 / factor;
  const tiles: Tile[] = [];
  for (let ty = Math.floor((wy - halfH) / TILE_PX); ty <= Math.floor((wy + halfH) / TILE_PX); ty++) {
    if (ty < 0 || ty >= n) continue;
    for (let tx = Math.floor((wx - halfW) / TILE_PX); tx <= Math.floor((wx + halfW) / TILE_PX); tx++) {
      const x = ((tx % n) + n) % n;
      tiles.push({
        key: `${z}/${tx}/${ty}`,
        url: `${base}/${z}/${x}/${ty}.png`,
        left: ((size.width / 2 + (tx * TILE_PX - wx) * factor) / size.width) * 100,
        top: ((size.height / 2 + (ty * TILE_PX - wy) * factor) / size.height) * 100,
        width: ((TILE_PX * factor) / size.width) * 100,
        height: ((TILE_PX * factor) / size.height) * 100,
      });
    }
  }
  return tiles;
}

/** Businesses per thousand residents, as text; null when there is no population to divide by. */
export function perThousand(count: number, residents: number): string | null {
  if (!(residents > 0)) return null;
  return ((count / residents) * 1000).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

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
