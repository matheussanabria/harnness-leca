// EP-26.06: hook variations of the cover (covers.ts), the capas chat block (chatBridge.ts and the legacy extractor).
// Pure TypeScript core through Node type stripping; no DOM, no network.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const load = (file) => import(pathToFileURL(path.join(__dirname, "../ui/web/src/features/carousel", file)).href);
const legacy = () => import(pathToFileURL(path.join(__dirname, "../ui/public/js/modules/canvas-chat-carousel.js")).href);
const base = async () =>
  (await load("normalize.ts")).normalize({ slides: [{ tipo: "capa", titulo: "Capa *original*" }, { tipo: "cta", titulo: "Fim" }] });

test("CP-01: stored variants are sanitized, capped at five and survive a reload", async () => {
  const { normalize } = await load("normalize.ts");
  const raw = Array.from({ length: 7 }, (_, i) => ({ titulo: `Gancho ${i} <script>x</script>`, origem: "chat", angulo: "tempo" }));
  const data = normalize({ schema: "carousel@1", meta: { capas: raw }, slides: [{ tipo: "capa", titulo: "A" }] });
  assert.equal(data.meta.capas.length, 5);
  assert.doesNotMatch(data.meta.capas[0].titulo, /script/);
  assert.equal(data.meta.capas[0].angulo, "tempo");
  const again = normalize(JSON.parse(JSON.stringify(data)));
  assert.deepEqual(again.meta.capas, data.meta.capas);
  const none = normalize({ meta: { capas: [{ titulo: "" }, "x"] }, slides: [{ titulo: "A" }] });
  assert.equal(none.meta.capas, undefined);
});

test("CP-02: new variants go first, keep the angle and push the oldest out past five", async () => {
  const { addCovers } = await load("covers.ts");
  let data = await base();
  for (let i = 0; i < 6; i += 1) data = addCovers(data, [{ titulo: `Gancho *${i}*`, angulo: "dinheiro" }], "chat");
  assert.equal(data.meta.capas.length, 5);
  assert.match(data.meta.capas[0].titulo, /<span class="hl">5<\/span>/);
  assert.match(data.meta.capas.at(-1).titulo, /1/);
  assert.equal(data.meta.capas[0].angulo, "dinheiro");
  assert.equal(addCovers(data, [{ titulo: "  " }], "chat"), data, "nothing to add keeps the same document");
});

test("CP-03: using a variant swaps it with the cover, which goes back to the list", async () => {
  const { addCovers, useCover, removeCover } = await load("covers.ts");
  const start = addCovers(await base(), [{ titulo: "Novo gancho", texto: "Sub", angulo: "tempo" }], "chat");
  const used = useCover(start, start.meta.capas[0].id);
  assert.equal(used.slides[0].titulo, "Novo gancho");
  assert.equal(used.slides[0].texto, "Sub");
  assert.equal(used.slides[1].titulo, "Fim", "other slides untouched");
  assert.equal(used.meta.capas.length, 1);
  assert.equal(used.meta.capas[0].origem, "anterior");
  assert.match(used.meta.capas[0].titulo, /original/);
  assert.match(used.meta.capas[0].usadaEm, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(start.slides[0].titulo, /original/, "pure: the old document is unchanged");
  assert.equal(removeCover(used, used.meta.capas[0].id).meta.capas.length, 0);
  assert.equal(useCover(start, "nope"), start);
});

test("CP-04: templates give one variant per angle; the chat request names only the chosen angles", async () => {
  const { coversFromAngles, coversPrompt } = await load("covers.ts");
  const data = coversFromAngles(await base(), ["tempo", "risco", "inexistente"]);
  assert.deepEqual(
    data.meta.capas.map((c) => [c.angulo, c.origem]).sort(),
    [
      ["risco", "molde"],
      ["tempo", "molde"],
    ],
  );
  assert.match(data.meta.capas[0].titulo, /\[/, "templates keep their brackets for the review to flag");
  const prompt = coversPrompt(["tempo", "lucro"]);
  assert.match(prompt, /2 variações/);
  assert.match(prompt, /- tempo: Tempo/);
  assert.doesNotMatch(prompt, /dinheiro|Risco/);
  assert.match(prompt, /<carrossel mode="capas">/);
});

test("CP-05: a capas block adds covers without touching the slides, also next to a slides block", async () => {
  const { applyCarouselBlocks } = await load("chatBridge.ts");
  const data = await base();
  const capas = { mode: "capas", body: JSON.stringify({ capas: [{ angulo: "tempo", titulo: "A *b*" }, { titulo: "C" }] }) };
  const only = applyCarouselBlocks(data, [capas]);
  assert.equal(only.applied, true);
  assert.equal(only.data.slides, data.slides);
  assert.equal(only.data.meta.capas.length, 2);
  const slides = { mode: "slides", body: JSON.stringify({ slides: [{ tipo: "capa", titulo: "X" }] }) };
  const both = applyCarouselBlocks(data, [slides, capas]);
  assert.deepEqual([both.data.slides.length, both.data.meta.capas.length], [1, 2]);
  const bad = applyCarouselBlocks(data, [{ mode: "capas", body: JSON.stringify({ capas: [] }) }]);
  assert.deepEqual([bad.applied, /não tem capas/.test(bad.error)], [false, true]);
  const { extractCarouselBlocks } = await legacy();
  const text = '<carrossel mode="capas">{"capas":[{"titulo":"A"}]}</carrossel> e <carrossel>{"slides":[]}</carrossel>';
  assert.deepEqual(
    extractCarouselBlocks(text).map((b) => b.mode),
    ["capas", "slides"],
  );
});
