// EP-26.02: brand kit from the business profile (contrast, fonts, stored palette) and the profile prompt summary.
// Pure TypeScript core, imported through Node type stripping. No DOM, no network.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const load = (file) => import(pathToFileURL(path.join(__dirname, "../ui/web/src/features/carousel", file)).href);

const profile = (principal, apoio, fontes = { titulo: "Oswald", texto: "Inter" }) => ({
  versao: 1,
  marca: { cores: { principal, apoio }, fontes },
});

test("CP-05: every brand palette keeps text at 4.5:1 or more, even with extreme brand colours", async () => {
  const { brandFromProfile, contrast } = await load("brand.ts");
  const pairs = [
    ["#ffff00", "#ffffff"],
    ["#ffffff", "#ffff66"],
    ["#000000", "#000000"],
    ["#ff5a1f", "#3e4152"],
    ["#7fff00", "#808080"],
    ["#1d4ed8", "#f5f5dc"],
  ];
  for (const [principal, apoio] of pairs) {
    const { paleta } = brandFromProfile(profile(principal, apoio));
    for (const tone of ["claro", "escuro"]) {
      const t = paleta[tone];
      assert.ok(contrast(t.fg, t.bg) >= 4.5, `${principal}/${apoio} ${tone} fg`);
      assert.ok(contrast(t.fg2, t.bg) >= 4.5, `${principal}/${apoio} ${tone} fg2`);
    }
    assert.ok(contrast(paleta.hl, paleta.escuro.bg) >= 4.5, `${principal}/${apoio} hl`);
    assert.ok(contrast(paleta.hlClaro, paleta.claro.bg) >= 4.5, `${principal}/${apoio} hlClaro`);
  }
});

test("CP-05: placeholders and unknown fonts fall back with a warning", async () => {
  const { brandFromProfile } = await load("brand.ts");
  const kit = brandFromProfile(profile("[#rrggbb]", "[a confirmar]", { titulo: "Comic Sans", texto: "[nome]" }));
  assert.equal(kit.paleta.ft, "Archivo Black");
  assert.equal(kit.paleta.fb, "Inter");
  assert.equal(kit.warnings.length, 3);
  assert.match(kit.warnings.join(" "), /Comic Sans/);
  const named = brandFromProfile(profile("#ff0000", "#112233", { titulo: "playfair display", texto: "Space Grotesk" }));
  assert.deepEqual([named.paleta.ft, named.paleta.fb, named.warnings.length], ["Playfair Display", "Space Grotesk", 0]);
});

test("CP-06: applying the brand sets template marca; a stored palette survives normalize, a forged one does not", async () => {
  const { applyBrand, brandFromProfile } = await load("brand.ts");
  const { normalize } = await load("normalize.ts");
  const { setTemplate } = await load("commands.ts");
  const base = normalize({ slides: [{ tipo: "capa", titulo: "Oi" }, { tipo: "cta", titulo: "Fim" }] });
  const { paleta } = brandFromProfile(profile("#e11d48", "#0f172a"));
  const branded = applyBrand(base, paleta);
  assert.equal(branded.meta.template, "marca");
  assert.equal(branded.meta.destaque, paleta.hl);
  const stored = normalize(JSON.parse(JSON.stringify(branded)));
  assert.deepEqual(stored.meta.paleta, paleta);
  const forged = normalize({ ...stored, meta: { ...stored.meta, paleta: { ...paleta, ft: "url(x)" } } });
  assert.equal(forged.meta.paleta, undefined);
  const back = setTemplate(setTemplate(stored, "neon"), "marca");
  assert.deepEqual([back.meta.destaque, back.meta.destaqueClaro], [paleta.hl, paleta.hlClaro]);
});

test("CP-07: the profile summary skips placeholders, stays short and rides with the roteiro", async () => {
  const { profilePrompt, PROFILE_PROMPT_MAX } = await load("profilePrompt.ts");
  const { carouselStatePayload } = await load("chatBridge.ts");
  const { normalize } = await load("normalize.ts");
  assert.equal(profilePrompt({ versao: 1, negocio: { nome: "[Nome do negócio]" } }), "");
  const text = profilePrompt({
    versao: 1,
    negocio: { nome: "Loja Aroma", nicho: "[nicho]", whatsapp: "5511999990000" },
    marca: { tom_de_voz: "acolhedor, simples" },
    dor: { resumo: "x".repeat(5000), como_controla_hoje: "caderno" },
    termos: { produto: "essência", cliente: "[cliente ou freguês]" },
    oferta: { teste_dias: 14, inclui: ["cadastro", "[item]"] },
  });
  assert.ok(text.length <= PROFILE_PROMPT_MAX);
  assert.match(text, /Loja Aroma/);
  assert.match(text, /produto = "essência"/);
  assert.match(text, /teste de 14 dias; cadastro/);
  assert.doesNotMatch(text, /\[|5511999990000/);
  const payload = carouselStatePayload(normalize({ slides: [{ titulo: "A" }] }), "b1", "T", 0, text);
  assert.ok(payload.outline.startsWith("Perfil do negócio"));
  assert.match(payload.outline, /Roteiro atual \(JSON\):\n\{/);
});

test("CP-09 (rota curta): template highlights stay at 4.5:1 unless the user picked the colour", async () => {
  const { normalize } = await load("normalize.ts");
  const { highlightOf, themeOf } = await load("render.ts");
  const { contrast } = await load("brand.ts");
  const { TEMPLATES, findTemplate } = await load("templates.ts");
  const { setTemplate } = await load("commands.ts");
  const base = normalize({ slides: [{ tipo: "capa", titulo: "A" }, { titulo: "B" }, { titulo: "C" }, { tipo: "cta", titulo: "D" }] });
  for (const t of TEMPLATES.filter((x) => x.id !== "marca")) {
    const data = setTemplate(base, t.id);
    for (let i = 0; i < data.slides.length; i += 1) {
      const bg = themeOf(data, i) === "claro" ? findTemplate(t.id).claroBg : findTemplate(t.id).escuroBg;
      assert.ok(contrast(highlightOf(data, i), bg) >= 4.5, `${t.id} slide ${i}`);
    }
  }
  const chosen = normalize({ meta: { template: "brand", destaque: "#ffff66", destaqueClaro: "#ffff66" }, slides: base.slides });
  assert.deepEqual([highlightOf(chosen, 0), highlightOf(chosen, 1)], ["#ffff66", "#ffff66"], "explicit colours are kept");
});
