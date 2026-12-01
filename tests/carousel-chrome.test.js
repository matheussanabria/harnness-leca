// EP-26.10: configurable slide chrome (chrome.ts). The default must reproduce the Carrossel MVP markup byte for byte
// (baseline captured before the change); every slot, progress style and hidden part is then checked. No DOM.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const load = (file) => import(pathToFileURL(path.join(__dirname, "../ui/web/src/features/carousel", file)).href);
const fixture = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/carousel", name), "utf8"));

test("CP-01: with the default chrome every slide renders exactly as before", async () => {
  const { normalize } = await load("normalize.ts");
  const { slideInnerHtml, slideClass } = await load("render.ts");
  const baseline = fixture("render-baseline.json");
  for (const [name, slides] of Object.entries(baseline)) {
    // The examples may omit the date, which then defaults to today: pin the month the baseline was captured in.
    const raw = fixture(`${name}.json`);
    const data = normalize({ ...raw, meta: { data: "Novembro 2026", ...raw.meta } });
    assert.equal(data.meta.elementos, undefined, "default chrome is not stored");
    slides.forEach((expected, i) => {
      assert.equal(slideClass(data, i), expected.cls, `${name} ${i} class`);
      assert.equal(slideInnerHtml(data, i, { editable: i % 2 === 0, assetUrl: (x) => `/a/${x}` }), expected.html, `${name} ${i}`);
    });
  }
});

const sample = async (meta = {}, slides) => {
  const { normalize } = await load("normalize.ts");
  return normalize({
    meta: { marca: "Loja", handle: "loja", data: "Nov 2026", ...meta },
    slides: slides ?? [{ tipo: "capa", titulo: "A" }, { titulo: "B", tag: "PASSO 1", icone: "fa-code" }, { tipo: "cta", titulo: "C" }],
  });
};

test("CP-02: any element goes to any slot; progress as dots, a filling bar or segments", async () => {
  const { topHtml, baseHtml } = await load("chrome.ts");
  const data = await sample({
    elementos: { topo: ["handle", "vazio", "progresso"], rodape: ["data", "pagina", "marca"], progresso: "barra", pagina: "simples" },
  });
  assert.equal(topHtml(data, 0), '<div class="s-top"><span>@loja</span><span></span><span class="s-prog s-prog-barra"><i style="width:33%"></i></span></div>');
  assert.equal(baseHtml(data, 2), '<div class="s-base"><span>Nov 2026</span><span>3/3</span><span>Loja</span></div>');
  const seg = await sample({ elementos: { rodape: ["vazio", "progresso", "vazio"], progresso: "segmentos" } });
  assert.match(baseHtml(seg, 1), /<span class="s-prog s-prog-seg"><i class="on"><\/i><i class="on"><\/i><i class=""><\/i><\/span>/);
  const auto = await sample();
  assert.match(topHtml(auto, 1), /<span><\/span><span>@loja<\/span><span class="s-tag">PASSO 1<\/span>/, "auto top keeps the MVP tag rule");
});

test("CP-03: swipe texts are editable and the stored chrome is cleaned", async () => {
  const { baseHtml, normalizeChrome, setChrome, DEFAULT_CHROME } = await load("chrome.ts");
  const data = await sample({ elementos: { deslizeTexto: "Deslize", finalTexto: "Guarde <b>" } });
  assert.match(baseHtml(data, 0), /<span class="s-arrasta">Deslize <i class="fa-solid fa-arrow-right"><\/i><\/span>/);
  assert.match(baseHtml(data, 2), /Guarde &lt;b&gt; <i class="fa-regular fa-bookmark">/);
  assert.equal(normalizeChrome({ ...DEFAULT_CHROME }), undefined, "the default is not stored");
  assert.deepEqual(normalizeChrome({ topo: ["x", "handle", "data"], rodape: [1, 2] }).topo, ["vazio", "handle", "data"]);
  assert.equal(setChrome(data, { ...DEFAULT_CHROME }).meta.elementos, undefined);
});

test("CP-04: layers hide any part on one slide and reorder the body; everything survives a reload", async () => {
  const { normalize } = await load("normalize.ts");
  const { slideInnerHtml } = await load("render.ts");
  const { toggleHidden, moveBodyPart } = await load("chrome.ts");
  let data = await sample();
  data = toggleHidden(data, 1, "topo");
  data = toggleHidden(data, 1, "linha");
  data = moveBodyPart(data, 1, "titulo", -1);
  const html = slideInnerHtml(data, 1);
  assert.doesNotMatch(html, /s-top|s-linha/);
  assert.ok(html.indexOf("s-titulo") < html.indexOf("s-icone"), "title moved above the icon");
  assert.match(slideInnerHtml(data, 0), /s-top/, "other slides untouched");
  const again = normalize(JSON.parse(JSON.stringify(data)));
  assert.deepEqual([again.slides[1].ocultar, again.slides[1].ordem?.slice(0, 2)], [["topo", "linha"], ["titulo", "icone"]]);
  assert.equal(moveBodyPart(data, 1, "titulo", -1).slides[1], data.slides[1], "the first part cannot go up");
  const shown = toggleHidden(toggleHidden(data, 1, "topo"), 1, "linha");
  assert.equal(shown.slides[1].ocultar, undefined, "showing everything again drops the list");
  const back = moveBodyPart(shown, 1, "titulo", 1);
  assert.equal(back.slides[1].ordem, undefined, "the default order is not stored");
});
