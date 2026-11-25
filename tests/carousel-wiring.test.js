// EP-26.01 CP-09: the carousel view is wired into the shell (Design tab, clean address, launcher card, catalog,
// chat bridge) and the chat side extracts <carrossel> blocks.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const ROOT = path.join(__dirname, "..");
const mod = (rel) => import(pathToFileURL(path.join(ROOT, rel)).href);
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("CP-09: Design tab, clean address, island view, screen registry and launcher card", async () => {
  const { VIEW_SCREENS, CANVAS_PATHS, routeFromLocation } = await mod("ui/public/js/shared/router.js");
  assert.ok(VIEW_SCREENS.includes("canvas-carousel"));
  assert.equal(CANVAS_PATHS["/carrosseis"], "canvas-carousel");
  assert.deepEqual(routeFromLocation({ pathname: "/carrosseis/", hash: "", search: "?p=_pessoal" }), { screen: "canvas-carousel", params: [] });
  const { ISLAND_DESIGN_VIEWS } = await mod("ui/public/js/modules/design-island-views.js");
  assert.ok(ISLAND_DESIGN_VIEWS.includes("canvas-carousel"));
  assert.match(read("ui/public/index.html"), /data-view="canvas-carousel"[^>]*>\s*<i class="fa-solid fa-images"><\/i> Carrosséis/);
  assert.match(read("ui/server/controllers/static.controller.js"), /"\/carrosseis"\]/);
  const { getScreenCatalog } = require("../ui/server/services/screen-state/registry");
  assert.ok(getScreenCatalog().some((s) => s.id === "canvas-carousel"));
  const { FEATURES } = require("../ui/server/features/manifest");
  const card = FEATURES.find((f) => f.id === "carrosseis");
  assert.equal(card.rota, "/carrosseis");
  assert.equal(card.escopo, "optional");
  assert.equal(card.escopoNaUrl, true);
  assert.ok(fs.existsSync(path.join(ROOT, "ui/web/src/islands/canvas-carousel/main.tsx")));
});

test("CP-09: catalog lists carousels and a new one starts with a valid carousel@1 document", async () => {
  const { canvasCatalogHtml } = await mod("ui/public/js/modules/design-canvas-catalog.js");
  const empty = canvasCatalogHtml([], { kind: "carousel" });
  assert.match(empty, /Nenhum carrossel no projeto/);
  const one = canvasCatalogHtml([{ id: "c1", title: "Apresentação", updatedAt: "2026-11-24T10:00:00Z" }], { kind: "carousel", selectedId: "c1" });
  assert.match(one, /fa-images/);
  assert.match(one, /Carrossel/);
  const { carouselStarter } = await mod("ui/public/js/modules/canvas-chat-carousel.js");
  const { checkKindData } = require("../ui/server/services/canvas/canvas-kinds");
  const starter = carouselStarter("Novo carrossel");
  assert.equal(checkKindData("carousel", starter), starter);
  assert.equal(starter.slides.length, 3);
});

test("CP-09: the chat bridge sends carousel rules and extracts <carrossel> blocks", async () => {
  const { extractCarouselBlocks, CAROUSEL_RULES } = await mod("ui/public/js/modules/canvas-chat-carousel.js");
  assert.match(CAROUSEL_RULES, /6 a 10 slides/);
  assert.match(CAROUSEL_RULES, /sem emojis/);
  const reply = 'Pronto.\n<carrossel>\n```json\n{"slides":[{"titulo":"A"}]}\n```\n</carrossel>\n<carrossel mode="replace">{"slides":[]}</carrossel>';
  assert.deepEqual(extractCarouselBlocks(reply), [
    { mode: "slides", body: '{"slides":[{"titulo":"A"}]}' },
    { mode: "replace", body: '{"slides":[]}' },
  ]);
  const bridge = await mod("ui/public/js/modules/canvas-chat-bridge.js");
  const listeners = {};
  globalThis.window = { addEventListener: (n, f) => { listeners[n] = f; }, dispatchEvent: () => true };
  try {
    bridge.setCanvasChatContext({ kind: "carousel", slug: "p" });
    listeners["harness:canvas-state"]({ detail: { boardId: "b1", kind: "carousel", title: "Apresentação", selectedId: "s1", selectedText: "slide 1: Capa", outline: '{"slides":[]}' } });
    const prompt = bridge.wrapCanvasPrompt("Faça um carrossel sobre IA");
    assert.match(prompt, /editor de Carrosséis/);
    assert.match(prompt, /Carrossel atual "Apresentação" \(slide aberto: "slide 1: Capa"\)/);
    assert.match(prompt, /Pedido do usuário:\nFaça um carrossel sobre IA$/);
  } finally {
    bridge.setCanvasChatContext(null);
    delete globalThis.window;
  }
});
