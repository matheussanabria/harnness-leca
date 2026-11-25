// EP-26.03: carousel briefing and its library (structures, funnel stages, awareness, angles, CTAs). Pure TypeScript
// core through Node type stripping; no DOM, no network.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const load = (file) => import(pathToFileURL(path.join(__dirname, "../ui/web/src/features/carousel", file)).href);
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

test("CP-01: every structure has one idea per slide, a cover first, a CTA last and fits 10 slides", async () => {
  const { STRUCTURES, skeletonLength } = await load("library/structures.ts");
  const { STAGES, CTAS } = await load("library/funnel.ts");
  const stages = new Set(STAGES.map((s) => s.id));
  const ctas = new Set(CTAS.map((c) => c.id));
  assert.equal(STRUCTURES.length, 11);
  assert.equal(new Set(STRUCTURES.map((s) => s.id)).size, 11);
  for (const s of STRUCTURES) {
    const first = s.steps[0];
    const last = s.steps.at(-1);
    assert.deepEqual([first.role, first.tipo, first.repeat], ["gancho", "capa", undefined], s.id);
    assert.deepEqual([last.role, last.tipo, last.repeat], ["cta", "cta", undefined], s.id);
    assert.equal(s.steps.filter((st) => st.tipo !== "conteudo").length, 2, `${s.id}: only cover and CTA are special`);
    assert.ok(skeletonLength(s) >= 4 && skeletonLength(s) <= 10, `${s.id} skeleton ${skeletonLength(s)}`);
    assert.ok(s.stages.length && s.stages.every((x) => stages.has(x)), `${s.id} stages`);
    assert.ok(s.ctas.length && s.ctas.every((x) => ctas.has(x)), `${s.id} ctas`);
    assert.ok(s.awareness.every((n) => n >= 1 && n <= 5), `${s.id} awareness`);
    for (const st of s.steps) {
      assert.ok(st.guide.length <= 160, `${s.id}/${st.role} guide length`);
      assert.doesNotMatch(st.guide, EMOJI);
      // A number is never asked for unconditionally: "número" only appears with a condition attached.
      if (/número/i.test(st.guide)) assert.match(st.guide, /só se|sem número|no perfil/i, `${s.id}/${st.role}`);
    }
  }
  const pairs = ["mito-verdade", "objecoes", "erro-comum"].map((id) => STRUCTURES.find((s) => s.id === id));
  for (const s of pairs) assert.match(s.steps[1].guide, /No mesmo slide/, `${s.id} keeps the pair on one slide`);
});

test("CP-02: the briefing keeps known ids only and survives a reload", async () => {
  const { normalizeBriefing } = await load("briefing.ts");
  const { normalize } = await load("normalize.ts");
  const { setBriefing } = await load("commands.ts");
  assert.equal(normalizeBriefing({ etapa: "vender", nivel: 9, estrutura: "x" }), undefined);
  const b = normalizeBriefing({ etapa: "atrair", nivel: 2, angulo: "tempo", estrutura: "pas", cta: "salvar", objetivo: ` ${"o".repeat(300)} ` });
  assert.deepEqual(Object.keys(b).sort(), ["angulo", "cta", "estrutura", "etapa", "nivel", "objetivo"]);
  assert.equal(b.objetivo.length, 200);
  const data = setBriefing(normalize({ slides: [{ titulo: "A" }] }), b);
  const reloaded = normalize(JSON.parse(JSON.stringify(data)));
  assert.deepEqual(reloaded.meta.briefing, b);
  assert.equal(setBriefing(reloaded, undefined).meta.briefing, undefined);
});

test("CP-03: structures that fit the stage and the awareness level come first", async () => {
  const { rankStructures } = await load("briefing.ts");
  const ranked = rankStructures({ etapa: "fechar", nivel: 5 });
  const fits = ranked.filter((r) => r.fits).map((r) => r.structure.id);
  assert.deepEqual(fits.sort(), ["caso-real", "objecoes"]);
  assert.ok(ranked.slice(0, fits.length).every((r) => r.fits));
  assert.equal(rankStructures({}).filter((r) => r.fits).length, 0);
  assert.equal(rankStructures({}).length, 11);
});

test("CP-04: the briefing prompt carries only the chosen pieces, the ethics line and the next awareness level", async () => {
  const { briefingPrompt, BRIEFING_PROMPT_MAX } = await load("briefing.ts");
  const text = briefingPrompt({ etapa: "atrair", nivel: 1, angulo: "risco", estrutura: "mito-verdade", cta: "comentar", objetivo: "Mostrar o risco do caderno" });
  assert.ok(text.length <= BRIEFING_PROMPT_MAX);
  assert.match(text, /^Briefing do carrossel/);
  assert.match(text, /Mito e verdade, de 4 a 6 slides/);
  assert.match(text, /mito-verdade \(conteudo, layout riscados\) \(2 a 4 slides\)/);
  assert.match(text, /valide a dor e mostre que existe saída/, "level 1 speaks at level 2");
  assert.match(text, /Risco do jeito atual/);
  assert.match(text, /pergunta simples/);
  assert.match(text, /Sem urgência ou escassez falsa/);
  assert.doesNotMatch(text, /PAS|Passo a passo|Tranquilidade|WhatsApp/);
  assert.equal(briefingPrompt(undefined), "");
  assert.equal(briefingPrompt({ objetivo: "" }), "");
});

test("CP-05: the skeleton follows the structure and the chat state carries profile, briefing and roteiro", async () => {
  const { skeletonRoteiro, briefingPrompt } = await load("briefing.ts");
  const { findStructure, skeletonLength } = await load("library/structures.ts");
  const { normalize } = await load("normalize.ts");
  const { carouselStatePayload } = await load("chatBridge.ts");
  for (const id of ["mito-verdade", "antes-depois", "passo-a-passo"]) {
    const data = normalize(skeletonRoteiro(id));
    assert.equal(data.slides.length, skeletonLength(findStructure(id)), id);
    assert.equal(data.slides[0].tipo, "capa");
    assert.equal(data.slides.at(-1).tipo, "cta");
  }
  const myths = normalize(skeletonRoteiro("mito-verdade"));
  assert.deepEqual([myths.slides[1].layout, myths.slides[1].blocos.length], ["riscados", 1]);
  assert.equal(skeletonRoteiro("nada"), null);

  const briefing = { estrutura: "pas", objetivo: "Teste" };
  const data = normalize({ meta: { briefing }, slides: [{ titulo: "A" }] });
  const outline = carouselStatePayload(data, "b1", "T", 0, "Perfil do negócio (use só o que está aqui):\n- Tom de voz: simples").outline;
  const [profileAt, briefingAt, roteiroAt] = ["Perfil do negócio", "Briefing do carrossel", "Roteiro atual (JSON):"].map((h) =>
    outline.indexOf(h),
  );
  assert.ok(profileAt === 0 && briefingAt > profileAt && roteiroAt > briefingAt, outline.slice(0, 200));
  assert.ok(outline.includes(briefingPrompt(briefing)));
  const plain = carouselStatePayload(normalize({ slides: [{ titulo: "A" }] }), "b1", "T", 0).outline;
  assert.ok(plain.startsWith("{"), "no profile and no briefing: only the roteiro, as in 26.01");
});
