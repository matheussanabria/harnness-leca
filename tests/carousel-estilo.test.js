// EP-26.16: per-layer look (position, size, layout, typography, appearance, fill, outline). Pure TypeScript core
// through Node type stripping; no DOM, no network.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const load = (file) => import(pathToFileURL(path.join(__dirname, "../ui/web/src/features/carousel", file)).href);
const sample = async () => {
  const { normalize } = await load("normalize.ts");
  return normalize({ meta: { marca: "Loja", handle: "loja" }, slides: [{ tipo: "capa", titulo: "A", texto: "B" }, { titulo: "C" }] });
};

test("CP-01: a look turns into CSS on the first tag of that layer only, and the other slide stays as it was", async () => {
  const { setEstilo } = await load("estilo.ts");
  const { slideInnerHtml } = await load("render.ts");
  const data = await sample();
  const base = slideInnerHtml(data, 0);
  const next = setEstilo(data, 0, "titulo", { x: 12, y: -8, rot: 3, w: 600, tam: 90, peso: 800, cor: "#FF0000", opac: 50 });
  const html = slideInnerHtml(next, 0);
  const tag = html.match(/<h2 class="s-titulo"[^>]*>/)[0];
  assert.match(tag, /transform:translate\(12px,-8px\) rotate\(3deg\)/);
  assert.match(tag, /width:600px/);
  assert.match(tag, /font-size:90px/);
  assert.match(tag, /font-weight:800/);
  assert.match(tag, /color:#ff0000/);
  assert.match(tag, /opacity:0\.5/);
  assert.ok(tag.indexOf("font-size:calc") < tag.indexOf("font-size:90px"), "the look comes last, so it wins");
  assert.equal(slideInnerHtml(next, 1), slideInnerHtml(data, 1));
  assert.notEqual(html, base);
  const cleared = { x: undefined, y: undefined, rot: undefined, w: undefined, tam: undefined, peso: undefined, cor: undefined, opac: undefined };
  assert.equal(slideInnerHtml(setEstilo(next, 0, "titulo", cleared), 0), base);
});

test("CP-02: values are cleaned: clamped numbers, hex colours, listed fonts, unknown keys dropped", async () => {
  const { normalizeEstilo, estiloCss } = await load("estilo.ts");
  const e = normalizeEstilo({ x: 99999, w: 2, cor: "red", fundo: "#abc", fonte: "Comic;}body{x:y", peso: 650, alinh: "diagonal", evil: "x", pad: [1, 2, 3], mar: [0, 0, 0, 0], opac: 140 });
  assert.deepEqual(e, { x: 2000, w: 8, opac: 100 });
  assert.equal(normalizeEstilo({ cor: "url(javascript:1)" }), undefined);
  assert.equal(estiloCss(undefined), "");
  const css = estiloCss(normalizeEstilo({ fonte: "Georgia", pad: [8, 16, 8, 16], contornoEsp: 2, contornoCor: "#112233", caixa: "center", w: 400 }));
  assert.match(css, /font-family:"Georgia"/);
  assert.match(css, /padding:8px 16px 8px 16px/);
  assert.match(css, /border:2px solid #112233/);
  assert.match(css, /margin-left:auto;margin-right:auto/);
});

test("CP-03: a locked layer keeps its look, reset goes back to automatic and a no-op returns the same document", async () => {
  const { setEstilo, resetEstilo } = await load("estilo.ts");
  const { toggleLocked } = await load("layers.ts");
  const data = await sample();
  const set = setEstilo(data, 0, "texto", { x: 5 });
  assert.equal(set.slides[0].estilos.texto.x, 5);
  assert.equal(setEstilo(set, 0, "texto", { x: 5 }), set, "same value, same document");
  const locked = toggleLocked(set, 0, "texto");
  assert.equal(setEstilo(locked, 0, "texto", { x: 99 }), locked);
  assert.equal(resetEstilo(locked, 0, "texto"), locked);
  const back = resetEstilo(set, 0, "texto");
  assert.equal(back.slides[0].estilos, undefined);
  assert.equal(setEstilo(data, 0, "nada", { x: 1 }), data, "unknown layer");
  assert.equal(setEstilo(data, 9, "texto", { x: 1 }), data, "unknown slide");
});

test("CP-04: extra elements take a look too, it goes when the element goes, and stale keys are cleaned on load", async () => {
  const { setEstilo } = await load("estilo.ts");
  const { addElement, removeElement } = await load("layers.ts");
  const { normalize } = await load("normalize.ts");
  const { slideInnerHtml } = await load("render.ts");
  let data = addElement(await sample(), 0, "cta");
  const id = data.slides[0].elementos[0].id;
  data = setEstilo(data, 0, `el:${id}`, { fundo: "#112233", raio: 24 });
  assert.match(slideInnerHtml(data, 0), /s-el-cta"[^>]*style="[^"]*border-radius:24px;background:#112233/);
  assert.equal(removeElement(data, 0, id).slides[0].estilos, undefined);
  const raw = JSON.parse(JSON.stringify(data));
  raw.slides[0].estilos["el:gone"] = { x: 4 };
  raw.slides[0].estilos.titulo = { x: 4 };
  const clean = normalize(raw);
  assert.deepEqual(Object.keys(clean.slides[0].estilos).sort(), [`el:${id}`, "titulo"].sort());
});

test("CP-05: the top and the footer take a look, and a slide with no look renders exactly as before", async () => {
  const { setEstilo } = await load("estilo.ts");
  const { slideInnerHtml } = await load("render.ts");
  const data = await sample();
  const moved = setEstilo(setEstilo(data, 0, "topo", { y: 10 }), 0, "rodape", { opac: 40 });
  const html = slideInnerHtml(moved, 0);
  assert.match(html, /<div class="s-top"[^>]*style="transform:translate\(0px,10px\)"/);
  assert.match(html, /class="s-base[^"]*"[^>]*style="opacity:0\.4"/);
  assert.doesNotMatch(slideInnerHtml(data, 0), /style="transform/);
});