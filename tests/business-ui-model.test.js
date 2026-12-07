// EP-38.08: pure rules of the screen (ui/web/src/features/business/model.ts).
const test = require("node:test");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

const load = () => import(pathToFileURL(path.join(__dirname, "..", "ui", "web", "src", "features", "business", "model.ts")).href);
const area = { lat: -22.7253, lon: -47.6492, radiusM: 1500, name: "t" };
const place = (id, lat, lon) => ({ id, name: id, address: null, category: null, phone: null, website: null, lat, lon });

test("38.08 CP-01: the center maps to the middle of the box and the circle edge stays inside it", async () => {
  const { projectPoints, circleRadiusPx } = await load();
  const [c, n] = projectPoints([place("c", area.lat, area.lon), place("n", area.lat + 1500 / 110540, area.lon)], area);
  assert.equal(Math.round(c.x), 200);
  assert.equal(Math.round(c.y), 170);
  assert.equal(Math.round(n.x), 200);
  assert.equal(Math.round(c.y - n.y), circleRadiusPx(), "1500 m north is exactly one radius up (y grows downward)");
});

test("38.08 CP-02: a partial scan explains why, a complete one says nothing", async () => {
  const { coverageNotice, isFinal, statusLabel } = await load();
  const scan = (status, code = null) => ({ status, code, area });
  assert.match(coverageNotice(scan("partially_completed", "cap_reached")), /teto/);
  assert.match(coverageNotice(scan("failed", "rate_limited")), /limitou/);
  assert.equal(coverageNotice(scan("completed")), null);
  assert.equal(isFinal("running"), false);
  assert.equal(isFinal("partially_completed"), true);
  assert.equal(statusLabel("partially_completed"), "Concluído em parte");
});

test("38.08: absent data reads as unknown, never as no", async () => {
  const { orUnknown } = await load();
  assert.equal(orUnknown(null), "desconhecido");
  assert.equal(orUnknown("  "), "desconhecido");
  assert.equal(orUnknown("(19) 3333-4444"), "(19) 3333-4444");
});

test("38.08: the form accepts comma decimals and names every problem", async () => {
  const { parseForm } = await load();
  const ok = parseForm({ lat: "-22,7253", lon: "-47,6492", radiusM: "1500" });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.lat, -22.7253);
  const bad = parseForm({ lat: "x", lon: "300", radiusM: "5" });
  assert.equal(bad.problems.length, 3);
});

test("38.11 CP-01: street tiles cover the map box and keep the pins' scale", async () => {
  const { tilesFor, circleRadiusPx } = await load();
  const tiles = tilesFor(area);
  assert.ok(tiles.length >= 1 && tiles.length <= 30, `tiles: ${tiles.length}`);
  const center = tiles.find((t) => t.left <= 50 && t.left + t.width >= 50 && t.top <= 50 && t.top + t.height >= 50);
  assert.ok(center, "one tile sits under the center");
  const [, z] = tiles[0].url.match(/tiles\/(\d+)\//);
  const boxPxPerTile = (center.width / 100) * 400;
  assert.ok(boxPxPerTile <= 256, "never enlarged");
  const metersPerTile = (40075016.686 * Math.cos((area.lat * Math.PI) / 180)) / 2 ** Number(z);
  const pxPerMeter = boxPxPerTile / metersPerTile;
  assert.ok(Math.abs(pxPerMeter - circleRadiusPx() / area.radiusM) / pxPerMeter < 0.001, "same scale as the circle");
  assert.match(tiles[0].url, /^\/api\/business\/tiles\/\d+\/\d+\/\d+\.png$/);
});

test("38.12: businesses per thousand residents, and nothing when nobody lives there", async () => {
  const { perThousand } = await load();
  assert.match(perThousand(200, 34000), /^5[,.]9$/);
  assert.match(perThousand(12, 33910), /^0[,.]4$/);
  assert.equal(perThousand(5, 0), null);
});

test("38.13 CP-01: zoom keeps the circle and the pins on one scale, and the circle grows when zoomed in", async () => {
  const { viewArea, circleOnView, projectPoint, circleRadiusPx } = await load();
  const center = { lat: area.lat, lon: area.lon };
  const home = circleOnView(area, viewArea(area, 1, center));
  assert.deepEqual([Math.round(home.cx), Math.round(home.cy), Math.round(home.r)], [200, 170, circleRadiusPx()]);
  const zoomed = viewArea(area, 2, center);
  assert.equal(zoomed.radiusM, area.radiusM / 2);
  assert.equal(Math.round(circleOnView(area, zoomed).r), circleRadiusPx() * 2);
  const east = projectPoint(area.lat, area.lon + 750 / (111320 * Math.cos((area.lat * Math.PI) / 180)), zoomed);
  assert.equal(Math.round(east.x - 200), circleRadiusPx(), "750 m is one half radius, which at zoom 2 reaches the old edge");
});

test("38.13 CP-02: zoom has limits, dragging moves the map with the pointer and a hidden place is found", async () => {
  const { clampZoom, MIN_ZOOM, MAX_ZOOM, viewArea, panCenter, inView, projectPoint } = await load();
  assert.equal(clampZoom(99), MAX_ZOOM);
  assert.equal(clampZoom(0.01), MIN_ZOOM);
  const view = viewArea(area, 1, { lat: area.lat, lon: area.lon });
  const before = projectPoint(area.lat, area.lon, view);
  const moved = viewArea(area, 1, panCenter(view, 50, -30));
  const after = projectPoint(area.lat, area.lon, moved);
  assert.ok(Math.abs(after.x - before.x - 50) < 0.01 && Math.abs(after.y - before.y + 30) < 0.01, "what was at the center follows the drag");
  assert.equal(inView(area.lat, area.lon, view), true);
  assert.equal(inView(area.lat + 0.05, area.lon, view), false);
});
