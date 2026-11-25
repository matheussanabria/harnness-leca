// EP-26.08: results per carousel (results.ts): stored publications, the draft, weighted rates, small samples and the
// comparison by angle and structure, plus api.loadAll over a fake fetch. No DOM, no network.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const load = (file) => import(pathToFileURL(path.join(__dirname, "../ui/web/src/features/carousel", file)).href);
const pub = (over) => ({ data: "2026-11-20", capa: "C", alcance: 1000, salvamentos: 20, compartilhamentos: 5, comentarios: 3, conversas: 2, notas: "", ...over });

test("CP-01: stored publications keep valid dates and non-negative counts, newest first, at most twenty", async () => {
  const { normalize } = await load("normalize.ts");
  const raw = [
    pub({ data: "2026-11-01", alcance: -5, salvamentos: "7", horas: 2.26, angulo: "tempo", estrutura: "pas" }),
    pub({ data: "ontem" }),
    pub({ data: "2026-11-10", angulo: "inventado", estrutura: "x" }),
    ...Array.from({ length: 25 }, (_, i) => pub({ data: `2025-01-${String((i % 28) + 1).padStart(2, "0")}` })),
  ];
  const data = normalize({ schema: "carousel@1", meta: { publicacoes: raw }, slides: [{ titulo: "A" }] });
  const list = data.meta.publicacoes;
  assert.equal(list.length, 20);
  assert.deepEqual([list[0].data, list[1].data], ["2026-11-10", "2026-11-01"]);
  assert.deepEqual([list[1].alcance, list[1].salvamentos, list[1].horas, list[1].angulo, list[1].estrutura], [0, 7, 2.3, "tempo", "pas"]);
  assert.equal(list[0].angulo, undefined, "unknown angle dropped");
  assert.deepEqual(normalize(JSON.parse(JSON.stringify(data))).meta.publicacoes, list);
});

test("CP-02: the draft takes today, the current cover and the briefing; add and remove are pure", async () => {
  const { normalize } = await load("normalize.ts");
  const { draftPublication, addPublication, removePublication } = await load("results.ts");
  const data = normalize({
    meta: { briefing: { angulo: "risco", estrutura: "mito-verdade" } },
    slides: [{ tipo: "capa", titulo: "O caderno *some*" }, { tipo: "cta", titulo: "Fim" }],
  });
  const draft = draftPublication(data, "2026-11-25");
  assert.deepEqual([draft.data, draft.capa, draft.angulo, draft.estrutura], ["2026-11-25", "O caderno some", "risco", "mito-verdade"]);
  const added = addPublication(data, { ...draft, alcance: 500 });
  assert.equal(added.meta.publicacoes.length, 1);
  assert.equal(data.meta.publicacoes, undefined, "original untouched");
  assert.equal(addPublication(data, { ...draft, data: "x" }), data, "invalid entry ignored");
  assert.equal(removePublication(added, draft.id).meta.publicacoes.length, 0);
});

test("CP-03: rates are weighted by reach and small samples are flagged", async () => {
  const { ratesOf, percent } = await load("results.ts");
  const r = ratesOf([pub({ alcance: 1000, salvamentos: 30, conversas: 1, horas: 2 }), pub({ alcance: 3000, salvamentos: 10, conversas: 3, horas: 2 })]);
  assert.equal(r.salvamento, 40 / 4000);
  assert.equal(r.conversa, 4 / 4000);
  assert.equal(r.horasPorConversa, 1);
  assert.equal(r.amostraPequena, true);
  assert.equal(percent(r.salvamento), "1%");
  assert.equal(percent(null), "-");
  const none = ratesOf([]);
  assert.deepEqual([none.salvamento, none.horasPorConversa, none.amostraPequena], [null, null, true]);
});

test("CP-04: the comparison groups by angle or structure across carousels, best conversation rate first", async () => {
  const { normalize } = await load("normalize.ts");
  const { compareBy } = await load("results.ts");
  const carousel = (pubs) => normalize({ meta: { publicacoes: pubs }, slides: [{ titulo: "A" }] });
  const all = [
    carousel([pub({ angulo: "tempo", estrutura: "pas", conversas: 1 }), pub({ angulo: "tempo", estrutura: "pas", data: "2026-11-21", conversas: 1 })]),
    carousel([pub({ angulo: "risco", estrutura: "pas", conversas: 9 }), pub({ conversas: 0, data: "2026-11-19" })]),
  ];
  const byAngle = compareBy(all, "angulo");
  assert.deepEqual(byAngle.map((r) => [r.name, r.posts]), [
    ["Risco do jeito atual", 1],
    ["Tempo", 2],
    ["Sem registro", 1],
  ]);
  const byStructure = compareBy(all, "estrutura");
  assert.equal(byStructure[0].name, "PAS: problema, agitação, solução");
  assert.equal(byStructure[0].posts, 3);
  assert.equal(byStructure[0].amostraPequena, false);
});

test("CP-05: loadAll reads every carousel of the project and skips the ones that fail", async () => {
  const { createCarouselApi } = await load("api.ts");
  const boards = {
    a: { id: "a", kind: "carousel", data: { schema: "carousel@1", meta: {}, slides: [{ titulo: "A" }] } },
    b: { id: "b", kind: "carousel", data: {} },
  };
  const fakeFetch = async (url) => {
    const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
    if (/boards\?/.test(url) && !/boards\/[^?]/.test(url))
      return json({ boards: [{ id: "a", kind: "carousel" }, { id: "b", kind: "carousel" }, { id: "c", kind: "carousel" }, { id: "d", kind: "board" }] });
    const id = url.match(/boards\/([^?/]+)/)[1];
    return boards[id] ? json({ board: boards[id] }) : json({ error: "nope" }, 404);
  };
  const all = await createCarouselApi("p", fakeFetch).loadAll();
  assert.equal(all.length, 1);
  assert.equal(all[0].slides[0].titulo, "A");
});
