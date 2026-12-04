// @ts-check
// EP-30.02: style profiles, contrast rule and the link with the scene validator.
const test = require("node:test");
const assert = require("node:assert/strict");
const { validateProfile, contrastRatio, tokensOf, fontsCssUrl, getProfile, listProfiles } = require("../ui/server/services/video-style-profiles.service");
const { safeBox, floorOf } = require("../ui/server/services/video-style-layout.service");
const { validateScenes } = require("../ui/server/services/video-scenes-schema.service");

const editorial = () => structuredClone(getProfile("editorial"));

test("CP-06: the editorial preset is valid and every colour pair meets the contrast rule", () => {
  const p = getProfile("editorial");
  assert.ok(p, "preset must load");
  assert.deepEqual(validateProfile(p), { ok: true, errors: [] });
  for (const bg of Object.values(p.backgrounds)) {
    assert.ok(contrastRatio(bg.color, bg.text) >= 4.5);
    assert.ok(contrastRatio(bg.color, bg.accent) >= 3);
  }
});

test("CP-07: light grey text on cream is rejected and the pair is named", () => {
  const p = editorial();
  p.backgrounds["bg-b"].text = "#C9C2B6";
  const r = validateProfile(p);
  assert.equal(r.ok, false);
  assert.deepEqual(r.errors.map((e) => [e.path, e.code]), [["backgrounds.bg-b.text", "contrast_low"]]);
  assert.ok(r.errors[0].message.includes("#C9C2B6") && r.errors[0].message.includes("#EFE6D8"));
});

test("CP-08: a scene that asks for bg-z is rejected against the profile, naming the token", () => {
  const doc = {
    schema: "video-scenes@1", title: "t", format: "9:16", fps: 30, style: "editorial",
    scenes: [{ id: "a", dur: 2000, background: "bg-z", blocks: [{ type: "chip", props: { text: "oi" } }] }],
  };
  const tokens = tokensOf(getProfile("editorial"));
  const r = validateScenes(doc, { tokens });
  assert.deepEqual(r.errors.map((e) => e.code), ["background_unknown"]);
  assert.ok(r.errors[0].message.includes("bg-z"));
  doc.scenes[0].background = "bg-c";
  assert.equal(validateScenes(doc, { tokens }).ok, true);
});

test("CP-09: the fonts URL carries the three profile families and only open-licence names", () => {
  const url = fontsCssUrl(getProfile("editorial"));
  assert.ok(url.startsWith("https://fonts.googleapis.com/css2?"));
  for (const f of ["Fraunces", "Inter", "JetBrains+Mono"]) assert.ok(url.includes(`family=${f}:wght@`), f);
  const p = editorial();
  p.fonts.display.family = "Helvetica Neue";
  assert.deepEqual(validateProfile(p).errors.map((e) => e.code), ["font_not_open"]);
});

test("contrastRatio matches the WCAG reference values", () => {
  assert.equal(Math.round(contrastRatio("#000000", "#FFFFFF")), 21);
  assert.equal(contrastRatio("#777777", "#777777"), 1);
});

test("accent below 3:1 is rejected", () => {
  const p = editorial();
  p.backgrounds["bg-a"].accent = "#2A2927";
  assert.deepEqual(validateProfile(p).errors.map((e) => e.path), ["backgrounds.bg-a.accent"]);
});

test("colours must be 6-digit hex: no CSS names, functions or injection", () => {
  for (const bad of ["red", "#fff", "rgb(0,0,0)", "#000000; background:url(x)"]) {
    const p = editorial();
    p.backgrounds["bg-a"].color = bad;
    assert.deepEqual(validateProfile(p).errors.map((e) => e.code), ["color_invalid"], bad);
  }
});

test("the three background tokens are required, no more and no fewer", () => {
  const p = editorial();
  delete p.backgrounds["bg-c"];
  assert.deepEqual(validateProfile(p).errors.map((e) => e.code), ["backgrounds_invalid"]);
  const q = editorial();
  q.backgrounds["bg-d"] = q.backgrounds["bg-a"];
  assert.deepEqual(validateProfile(q).errors.map((e) => e.code), ["backgrounds_invalid"]);
});

test("text scale must grow and the legacy fractional safe area must stay within a quarter of the frame", () => {
  const p = editorial();
  delete p.type; // no floor declared: only the scale order is checked
  p.textScale = { small: 60, medium: 58, large: 112 };
  p.safeArea = { top: 0.08, bottom: 0.12, left: 0.4, right: 0.07 };
  assert.deepEqual(validateProfile(p).errors.map((e) => e.code).sort(), ["safe_area_invalid", "scale_invalid"]);
});

test("EP-30.15: the editorial preset sets the type floor and the px safe area of the Reels interface", () => {
  const p = getProfile("editorial");
  assert.deepEqual(p.type.floorPx, { absolute: 44, body: 56, caption: 64 });
  assert.deepEqual(p.safeArea, { top: 220, bottom: 480, side: 64 });
  assert.ok(p.textScale.small >= p.type.floorPx.body && p.textScale.medium >= p.type.floorPx.caption);
  assert.deepEqual(safeBox(p, { w: 1080, h: 1920 }), { x0: 64, x1: 1016, y0: 220, y1: 1440 });
  assert.deepEqual(floorOf({}), { absolute: 44, body: 56, caption: 64 }, "the default floor applies without the field");
});

test("EP-30.15 CP-03: a font below the declared floor is rejected with the path of the field", () => {
  const small = editorial();
  small.textScale.small = 40;
  assert.deepEqual(validateProfile(small).errors.map((e) => [e.path, e.code]), [["textScale.small", "below_floor"]]);
  const medium = editorial();
  medium.textScale.medium = 60;
  assert.deepEqual(validateProfile(medium).errors.map((e) => [e.path, e.code]), [["textScale.medium", "below_floor"]]);
  const bad = editorial();
  bad.type.floorPx = { absolute: 60, body: 56, caption: 64 };
  assert.deepEqual(validateProfile(bad).errors.map((e) => [e.path, e.code]), [["type.floorPx", "floor_invalid"]]);
});

test("EP-30.15: the px safe area is validated per side, and a profile without type.floorPx stays valid", () => {
  const p = editorial();
  p.safeArea = { top: 220, bottom: 900, side: 64.5 };
  assert.deepEqual(validateProfile(p).errors.map((e) => e.path).sort(), ["safeArea.bottom", "safeArea.side"]);
  const legacy = editorial();
  delete legacy.type;
  legacy.textScale = { small: 34, medium: 58, large: 112 };
  legacy.safeArea = { top: 0.08, bottom: 0.12, left: 0.07, right: 0.07 };
  assert.deepEqual(validateProfile(legacy), { ok: true, errors: [] });
  assert.deepEqual(safeBox(legacy, { w: 1080, h: 1920 }), { x0: 1080 * 0.07, x1: 1080 * (1 - 0.07), y0: 1920 * 0.08, y1: 1920 * (1 - 0.12) });
});

test("EP-30.15: the px safe area is capped on frames with no Reels interface (16:9 and 1:1)", () => {
  const p = getProfile("editorial");
  assert.deepEqual(safeBox(p, { w: 1920, h: 1080 }), { x0: 64, x1: 1856, y0: 151, y1: 810 });
  assert.deepEqual(safeBox(p, { w: 1080, h: 1080 }), { x0: 64, x1: 1016, y0: 151, y1: 810 });
});

test("getProfile and listProfiles: known id loads, unknown and path-like ids do not", () => {
  assert.deepEqual(listProfiles(), ["editorial"]);
  assert.equal(getProfile("nope"), null);
  assert.equal(getProfile("../editorial"), null);
  assert.equal(validateProfile(null).ok, false);
});
