// EP-26.05: automatic carousel review. Text checks (review.ts), contrast on painted slides (reviewContrast.ts, with a
// stubbed DOM) and the chat composer prefill of the legacy bridge. No browser, no network.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const load = (file) => import(pathToFileURL(path.join(__dirname, "../ui/web/src/features/carousel", file)).href);
const legacy = () => import(pathToFileURL(path.join(__dirname, "../ui/public/js/modules/canvas-chat-carousel.js")).href);
const codes = (findings, slide) => findings.filter((f) => slide === undefined || f.slide === slide).map((f) => f.code);

test("CP-01: a clean carousel has no findings", async () => {
  const { normalize } = await load("normalize.ts");
  const { reviewCarousel } = await load("review.ts");
  const data = normalize({
    slides: [
      { tipo: "capa", titulo: "Seu estoque cabe no *celular*" },
      { titulo: "Papel some", texto: "O caderno molha, rasga e some no dia em que você mais precisa dele." },
      // One ask only: "salve" plus "comente" would be two (the 26.13 language check).
      { tipo: "cta", titulo: "Salve para *depois*", texto: "Assim você encontra quando precisar." },
    ],
  });
  assert.deepEqual(reviewCarousel(data), []);
});

test("CP-02: length, two ideas, emoji, urgency, placeholders and small type are flagged on their slide", async () => {
  const { normalize } = await load("normalize.ts");
  const { reviewCarousel } = await load("review.ts");
  const data = normalize({
    slides: [
      { tipo: "capa", titulo: "x".repeat(80) },
      { titulo: "Primeira ideia. Segunda ideia", texto: "y".repeat(230) },
      { titulo: "Só hoje, últimas vagas", texto: "Promoção \u{1F525} [a confirmar]", tamanho: { titulo: 1, texto: 0.7 } },
      { tipo: "cta", titulo: "Fim" },
    ],
  });
  const f = reviewCarousel(data);
  assert.deepEqual(codes(f, 0), ["titulo-longo"]);
  assert.deepEqual(codes(f, 1).sort(), ["duas-ideias", "texto-longo"]);
  assert.deepEqual(codes(f, 2).sort(), ["a-confirmar", "emoji", "fonte-pequena", "urgencia"]);
  assert.equal(f.find((x) => x.code === "emoji").severity, "erro");
  assert.match(f.find((x) => x.code === "titulo-longo").message, /Gancho com 80 caracteres \(até 70\)/);
});

test("CP-03: CTA count and position, cover first, and the briefing fit are checked", async () => {
  const { normalize } = await load("normalize.ts");
  const { reviewCarousel } = await load("review.ts");
  const noCta = reviewCarousel(normalize({ slides: [{ tipo: "conteudo", titulo: "A" }, { titulo: "B" }] }));
  assert.deepEqual(codes(noCta).sort(), ["sem-capa", "sem-cta"]);
  const twoCtas = reviewCarousel(
    normalize({ slides: [{ tipo: "capa", titulo: "A" }, { tipo: "cta", titulo: "B" }, { titulo: "C" }, { tipo: "cta", titulo: "D" }] }),
  );
  assert.deepEqual(codes(twoCtas), ["cta-duplo"]);
  const briefed = normalize({
    meta: { briefing: { etapa: "atrair", estrutura: "lista-sinais" } },
    slides: [{ tipo: "capa", titulo: "A" }, { titulo: "B" }, { tipo: "cta", titulo: "Compre agora", texto: "Peça seu orçamento" }],
  });
  assert.deepEqual(codes(reviewCarousel(briefed)).sort(), ["cta-compra-no-topo", "fora-da-estrutura"]);
});

test("CP-04: numbers need the business profile; the review prompt carries the findings", async () => {
  const { normalize } = await load("normalize.ts");
  const { reviewCarousel, reviewPrompt, REVIEW_PROMPT_MAX } = await load("review.ts");
  const data = normalize({
    slides: [
      { tipo: "capa", titulo: "Venda 30% mais" },
      { titulo: "Teste por R$ 49", texto: "E economize 3x mais tempo." },
      { tipo: "cta", titulo: "Fim" },
    ],
  });
  const without = reviewCarousel(data);
  assert.equal(without.filter((f) => f.code === "numero-sem-fonte").length, 3);
  const withProfile = reviewCarousel(data, { versao: 1, oferta: { preco_mensal: "R$ 49", inclui: ["30% mais vendas"] } });
  assert.deepEqual(
    withProfile.filter((f) => f.code === "numero-sem-fonte").map((f) => f.slide),
    [1],
    "only 3x is still unsupported",
  );
  const prompt = reviewPrompt(data, without);
  assert.ok(prompt.length <= REVIEW_PROMPT_MAX);
  assert.match(prompt, /skill carousel-copy/);
  assert.match(prompt, /Slide 1: "30%" não está no perfil/);
  assert.match(prompt, /<carrossel mode="slides">/);
});

test("CP-05: contrast is measured on the painted colours, markers included, image slides skipped", async () => {
  const { contrastFindings, cssColorToHex } = await load("reviewContrast.ts");
  assert.equal(cssColorToHex("rgb(255, 0, 16)"), "#ff0010");
  assert.equal(cssColorToHex("rgba(0, 0, 0, 0)"), null);
  const el = (cls, color, bg = "rgba(0, 0, 0, 0)", text = "x") => ({ cls, color, bg, textContent: text });
  const card = (index, slideBg, parts, img = false) => ({
    dataset: { slideIndex: String(index) },
    querySelector: () => ({
      classList: { contains: (c) => img && c === "com-img" },
      bg: slideBg,
      querySelector: (sel) => parts.find((p) => sel.split(",").some((s) => s.trim() === p.cls)) ?? null,
    }),
  });
  const root = {
    querySelectorAll: () => [
      card(0, "rgb(235, 235, 235)", [el(".s-titulo", "rgb(29, 31, 43)"), el(".s-titulo .hl", "rgb(255, 230, 0)")]),
      card(1, "rgb(62, 65, 82)", [el(".s-texto", "rgb(90, 90, 100)")]),
      card(2, "rgb(255, 255, 255)", [el(".s-titulo .hl", "rgb(0, 0, 0)", "rgb(255, 230, 0)")]),
      card(3, "rgb(255, 255, 255)", [el(".s-titulo", "rgb(250, 250, 250)")], true),
    ],
  };
  const view = { getComputedStyle: (n) => ({ backgroundColor: n.bg, color: n.color }) };
  const found = contrastFindings(root, view);
  assert.deepEqual(
    found.map((f) => [f.slide, f.severity, f.message.split(" ")[0]]),
    [
      [0, "erro", "Destaque"],
      [1, "erro", "Texto"],
    ],
  );
});

test("CP-06: the prefill fills the Studio composer without sending", async () => {
  const { fillChatComposer, CHAT_PREFILL_EVENT } = await legacy();
  const { CHAT_PREFILL_EVENT: islandName } = await import(
    pathToFileURL(path.join(__dirname, "../ui/web/src/islands/canvas-carousel/useReview.ts")).href
  ).catch(() => ({ CHAT_PREFILL_EVENT: "harness:chat-prefill" }));
  assert.equal(CHAT_PREFILL_EVENT, islandName);
  const events = [];
  const input = { value: "", focus: () => events.push("focus"), dispatchEvent: (e) => events.push(e.type) };
  const doc = { getElementById: (id) => (id === "studioChatInput" ? input : null) };
  assert.equal(fillChatComposer({ detail: { text: "Revise" } }, doc), true);
  assert.equal(input.value, "Revise");
  assert.deepEqual(events, ["input", "focus"]);
  assert.equal(fillChatComposer({ detail: {} }, doc), false);
  assert.equal(fillChatComposer({ detail: { text: "x" } }, { getElementById: () => null }), false);
});
