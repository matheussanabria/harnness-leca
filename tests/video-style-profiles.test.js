// @ts-check
// EP-30.02: style profiles, contrast rule and the link with the scene validator.
const test = require("node:test");
const assert = require("node:assert/strict");
const { validateProfile, contrastRatio, tokensOf, fontsCssUrl, getProfile, listProfiles } = require("../ui/server/services/video-style-profiles.service");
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

test("text scale must grow and safe area must stay within a quarter of the frame", () => {
  const p = editorial();
  p.textScale = { small: 60, medium: 58, large: 112 };
  p.safeArea.left = 0.4;
  assert.deepEqual(validateProfile(p).errors.map((e) => e.code).sort(), ["safe_area_invalid", "scale_invalid"]);
});

test("getProfile and listProfiles: known id loads, unknown and path-like ids do not", () => {
  assert.deepEqual(listProfiles(), ["editorial"]);
  assert.equal(getProfile("nope"), null);
  assert.equal(getProfile("../editorial"), null);
  assert.equal(validateProfile(null).ok, false);
});
