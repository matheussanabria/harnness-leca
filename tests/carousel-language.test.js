// EP-26.13: language checks of the automatic review (language.ts), from the copy feedback on a published series, and
// the chat rule that caused the triple-ask CTAs. No DOM, no network.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const load = (file) => import(pathToFileURL(path.join(__dirname, "../ui/web/src/features/carousel", file)).href);
const legacy = () => import(pathToFileURL(path.join(__dirname, "../ui/public/js/modules/canvas-chat-carousel.js")).href);
const run = async (slides) => {
  const { normalize } = await load("normalize.ts");
  const { languageFindings } = await load("language.ts");
  return languageFindings(normalize({ slides }));
};

test("CP-01: standalone question words need the accent; inside a question they do not", async () => {
  const f = await run([
    { tipo: "capa", titulo: "Capa" },
    { tag: "O QUE (WHAT)", titulo: "É a instrução-base" },
    { tag: "POR QUE", titulo: "Por que usar skills?" },
    { tag: "O QUÊ", titulo: "O que é uma skill" },
    { tipo: "cta", titulo: "Salve" },
  ]);
  assert.deepEqual(
    f.filter((x) => x.code === "acento-pergunta").map((x) => [x.slide, x.message.slice(0, 9)]),
    [
      [1, '"O QUE" s'],
      [2, '"POR QUE"'],
    ],
  );
});

test("CP-02: acronym plurals, long sentences and a CTA with several asks are flagged", async () => {
  const long = Array.from({ length: 30 }, (_, i) => `palavra${i}`).join(" ");
  const f = await run([
    { tipo: "capa", titulo: "Os LLM's no trabalho" },
    { titulo: "Ideia", texto: `${long}.` },
    { tipo: "cta", titulo: "Salve e compartilhe", texto: "Comente qual você já usa." },
  ]);
  const codes = f.map((x) => [x.slide, x.code]);
  assert.deepEqual(codes.filter(([, c]) => c !== "jargao"), [
    [0, "plural-sigla"],
    [1, "frase-longa"],
    [2, "cta-varios-pedidos"],
  ]);
  assert.match(f.find((x) => x.code === "cta-varios-pedidos").message, /3 coisas \(salvar, compartilhar, comentar\)/);
  const single = await run([
    { tipo: "capa", titulo: "A" },
    { tipo: "cta", titulo: "Salve para depois", texto: "Na próxima vez, siga os 4 passos." },
  ]);
  assert.equal(single.length, 0, "one ask is fine, and following steps is not an ask");
  const follow = await run([{ tipo: "capa", titulo: "A" }, { tipo: "cta", titulo: "Salve e siga a Codificadores" }]);
  assert.equal(follow.filter((x) => x.code === "cta-varios-pedidos").length, 1);
});

test("CP-03: jargon is flagged once, where it first appears, unless explained there", async () => {
  const f = await run([
    { tipo: "capa", titulo: "System prompt em 5W2H" },
    { titulo: "Onde fica", texto: "Vai em um campo da API. A API recebe o texto." },
    { titulo: "Token", texto: "Token é um pedaço de palavra que a IA lê." },
    // Apposition and "one word + parenthesis" count as explanations too.
    { titulo: "Custo", texto: "Cada subagente gasta tokens próprios (pedaços de texto lidos). O LLM, a tecnologia do ChatGPT, cobra por eles." },
    { tipo: "cta", titulo: "Salve" },
  ]);
  const jargon = f.filter((x) => x.code === "jargao").map((x) => [x.slide, x.message.split('"')[1]]);
  assert.deepEqual(jargon, [
    [1, "API"],
    [0, "prompt"],
    [0, "5W2H"],
  ]);
});

test("CP-04: the review prompt asks for the language pass and the chat rule asks for one CTA", async () => {
  const { normalize } = await load("normalize.ts");
  const { reviewPrompt } = await load("review.ts");
  assert.match(reviewPrompt(normalize({ slides: [{ titulo: "A" }] }), []), /ortografia e o sentido/);
  const { CAROUSEL_RULES } = await legacy();
  assert.match(CAROUSEL_RULES, /UM pedido só/);
  assert.match(CAROUSEL_RULES, /termo técnico explicado/);
  assert.doesNotMatch(CAROUSEL_RULES, /cta pedindo salvar, compartilhar ou comentar/);
});
