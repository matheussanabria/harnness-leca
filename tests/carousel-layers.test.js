// EP-26.14: Atelier-style layers in the carousel editor. Locks, drag reorder, extra elements, the adapter to the
// generic inspector model and the drawn slide. Pure TypeScript core through Node type stripping; no DOM, no network.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const load = (file) => import(pathToFileURL(path.join(__dirname, "../ui/web/src/features/carousel", file)).href);
const sample = async (slides) => {
  const { normalize } = await load("normalize.ts");
  return normalize({
    meta: { marca: "Loja", handle: "loja" },
    slides: slides ?? [
      { tipo: "capa", titulo: "A", texto: "B", icone: "fa-code" },
      { titulo: "C", texto: "D", chips: ["x"] },
      { tipo: "cta", titulo: "E" },
    ],
  });
};
const order = (data, i) => data.slides[i].ordem ?? ["icone", "titulo", "linha", "blocos", "texto", "chips"];

test("CP-01: the layer groups list the slide parts in drawing order, with fixed ends and an elements group on demand", async () => {
  const { slideGroups } = await load("slide-tree.ts");
  const { addElement } = await load("layers.ts");
  const data = await sample();
  const [slide] = slideGroups(data, 0);
  assert.deepEqual(
    slide.nodes.map((n) => [n.id, n.movable]),
    [["topo", false], ["icone", true], ["titulo", true], ["linha", true], ["blocos", true], ["texto", true], ["chips", true], ["rodape", false]],
  );
  assert.equal(slide.nodes.find((n) => n.id === "blocos").badge, "(vazio)");
  assert.equal(slideGroups(data, 0).length, 1);
  const withEl = slideGroups(addElement(data, 0, "cta"), 0);
  assert.deepEqual(withEl.map((g) => g.id), ["slide", "elementos"]);
  assert.match(withEl[1].nodes[0].id, /^el:/);
  assert.equal(withEl[1].nodes[0].removable, true);
});

test("CP-02: a lock freezes the layer: no reorder, not editable on the slide, and the other slides are untouched", async () => {
  const { toggleLocked, reorderBody, moveBody, isLocked } = await load("layers.ts");
  const { slideInnerHtml } = await load("render.ts");
  let data = await sample();
  data = toggleLocked(data, 1, "titulo");
  assert.deepEqual([isLocked(data.slides[1], "titulo"), isLocked(data.slides[0], "titulo")], [true, false]);
  const editable = slideInnerHtml(data, 1, { editable: true });
  assert.match(editable, /data-campo="texto"[^>]*contenteditable/);
  assert.doesNotMatch(editable.match(/<h2 class="s-titulo"[^>]*>/)[0], /contenteditable/);
  assert.match(slideInnerHtml(data, 0, { editable: true }).match(/<h2 class="s-titulo"[^>]*>/)[0], /contenteditable/);
  assert.equal(reorderBody(data, 1, "titulo", "texto"), data, "a locked layer does not move by drag");
  assert.equal(reorderBody(data, 1, "texto", "titulo"), data, "nor is it displaced by another");
  assert.equal(moveBody(data, 1, "titulo", 1), data, "nor by the arrows");
  assert.equal(moveBody(data, 1, "linha", -1), data, "a neighbour that is locked is not displaced");
  assert.deepEqual(order(moveBody(data, 1, "texto", -1), 1).slice(2, 5), ["linha", "texto", "blocos"], "free layers still move");
  const unlocked = toggleLocked(data, 1, "titulo");
  assert.equal(unlocked.slides[1].travadas, undefined, "unlocking everything drops the list");
});

test("CP-03: drag moves a layer onto another one; the default order is not stored", async () => {
  const { reorderBody } = await load("layers.ts");
  const data = await sample();
  const moved = reorderBody(data, 0, "texto", "icone");
  assert.deepEqual(order(moved, 0).slice(0, 3), ["texto", "icone", "titulo"]);
  assert.equal(moved.slides[1].ordem, undefined, "other slides keep the default");
  const swapped = reorderBody(data, 0, "chips", "texto");
  assert.deepEqual(order(swapped, 0), ["icone", "titulo", "linha", "blocos", "chips", "texto"]);
  assert.equal(reorderBody(swapped, 0, "texto", "chips").slides[0].ordem, undefined, "back to the default: nothing stored");
  assert.equal(reorderBody(data, 0, "titulo", "titulo"), data, "dropping on itself changes nothing");
});

test("CP-04: extra elements are added, drawn after the body, edited, hidden, locked, moved and removed", async () => {
  const { addElement, updateElement, toggleElementHidden, toggleElementLocked, moveElement, removeElement } = await load("layers.ts");
  const { slideInnerHtml } = await load("render.ts");
  let data = await sample();
  for (const tipo of ["cta", "codigo", "loading", "paginacao", "arroba", "texto"]) data = addElement(data, 1, tipo);
  const [cta, codigo] = data.slides[1].elementos;
  let html = slideInnerHtml(data, 1);
  assert.match(html, /class="s-el s-el-cta"[^>]*><span>Saiba mais<\/span>/);
  assert.match(html, /<pre class="s-el s-el-codigo"[^>]*><code>npm install<\/code>/);
  assert.match(html, /s-el-loading[^>]*><i style="width:67%">/);
  assert.match(html, /s-el-pagina[^>]*>02\/03</);
  assert.match(html, /s-el-arroba[^>]*>@loja</);
  assert.ok(html.indexOf("s-chips") < html.indexOf("s-el-cta"), "elements come after the body parts");
  data = updateElement(data, 1, cta.id, { texto: "Chame <b>agora</b>" });
  assert.match(slideInnerHtml(data, 1), /Chame &lt;b&gt;agora&lt;\/b&gt;/, "plain text is escaped");
  data = toggleElementHidden(data, 1, codigo.id);
  assert.doesNotMatch(slideInnerHtml(data, 1), /s-el-codigo/);
  data = toggleElementLocked(data, 1, cta.id);
  assert.equal(updateElement(data, 1, cta.id, { texto: "x" }).slides[1].elementos[0].conteudo.texto, "Chame <b>agora</b>", "a locked element is not edited");
  assert.equal(removeElement(data, 1, cta.id).slides[1].elementos.length, 6, "nor removed");
  assert.equal(moveElement(data, 1, cta.id, 1).slides[1].elementos[0].id, cta.id, "nor moved");
  const dragged = moveElement(data, 1, data.slides[1].elementos[5].id, data.slides[1].elementos[2].id);
  assert.equal(dragged.slides[1].elementos[2].tipo, "texto");
  assert.equal(removeElement(dragged, 1, dragged.slides[1].elementos[2].id).slides[1].elementos.length, 5);
  assert.equal(slideInnerHtml(data, 0).includes("s-el"), false, "other slides have none");
});

test("CP-05: stored elements and locks are cleaned on load and survive a reload", async () => {
  const { normalize } = await load("normalize.ts");
  const { addElement, toggleLocked, MAX_ELEMENTS } = await load("layers.ts");
  const dirty = normalize({
    slides: [
      {
        titulo: "A",
        travadas: ["titulo", "inventado", "titulo"],
        elementos: [
          { id: "ok", tipo: "cta", conteudo: { texto: "x".repeat(200), extra: 1 } },
          { tipo: "script", conteudo: {} },
          ...Array.from({ length: 20 }, () => ({ tipo: "loading" })),
        ],
      },
    ],
  });
  const s = dirty.slides[0];
  assert.deepEqual(s.travadas, ["titulo"]);
  assert.equal(s.elementos.length, MAX_ELEMENTS);
  assert.deepEqual([s.elementos[0].tipo, s.elementos[0].conteudo.texto.length, "extra" in s.elementos[0].conteudo], ["cta", 60, false]);
  let data = toggleLocked(addElement(await sample(), 2, "texto"), 2, "chips");
  const again = normalize(JSON.parse(JSON.stringify(data)));
  assert.deepEqual([again.slides[2].travadas, again.slides[2].elementos.length], [["chips"], 1]);
  for (let k = 0; k < 15; k += 1) data = addElement(data, 2, "texto");
  assert.equal(data.slides[2].elementos.length, MAX_ELEMENTS, "the twelve-element cap holds");
});

test("CP-07: the starter carousel and the chat example are clean, and the review reads the text of the extra elements", async () => {
  const { normalize } = await load("normalize.ts");
  const { reviewCarousel } = await load("review.ts");
  const { addElement, updateElement } = await load("layers.ts");
  const { carouselStarter, CAROUSEL_RULES } = await import(pathToFileURL(path.join(__dirname, "../ui/public/js/modules/canvas-chat-carousel.js")).href);
  let data = normalize(carouselStarter("T"));
  assert.deepEqual(reviewCarousel(data), [], "a new carousel starts with no review finding");
  const example = JSON.parse(CAROUSEL_RULES.match(/<carrossel mode="slides">\n(.*)\n<\/carrossel>/)[1]);
  const cta = example.slides.at(-1);
  assert.doesNotMatch(`${cta.titulo} ${cta.texto}`, /compartilh.*coment|coment.*compartilh/i, "the example in the rule asks for one thing");
  data = addElement(data, 0, "texto");
  data = updateElement(data, 0, data.slides[0].elementos[0].id, { texto: "Só hoje, 40% de desconto" });
  const codes = reviewCarousel(data, null).filter((f) => f.slide === 0).map((f) => f.code);
  assert.ok(codes.includes("urgencia") && codes.includes("numero-sem-fonte"), `element text reviewed: ${codes}`);
});
