// EP-28.03: pure rules of the clip suggestions (ui/web/src/features/video/suggest-model.ts) and the client calls.
const test = require("node:test");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

const dir = path.join(__dirname, "..", "ui", "web", "src", "features", "video");
const load = () => import(pathToFileURL(path.join(dir, "suggest-model.ts")).href);
const loadApi = () => import(pathToFileURL(path.join(dir, "api.ts")).href);

const model = (id, label = id) => ({ id, label, note: "" });
const engine = (over = {}) => ({ id: "claude", label: "Claude", where: "remote", available: true, models: [model("haiku", "Haiku"), model("sonnet", "Sonnet")], readsImages: false, ...over });
const ENGINES = [
  engine({ id: "gemini", label: "Gemini", available: false, soon: true, models: [] }),
  engine(),
  engine({ id: "ollama", label: "Ollama", where: "local", models: [model("qwen3.5:4b", "qwen3.5:4b")] }),
];
const mk = (atMs, strength = "forte", kind = "volume") => ({ atMs, strength, kind });

test("engines are grouped local first; Claude Haiku is the default when it can run, else the first choosable", async () => {
  const { groupEngines, defaultChoice, isChoosable, resolveChoice } = await load();
  const g = groupEngines(ENGINES);
  assert.deepEqual(g.local.map((e) => e.id), ["ollama"]);
  assert.deepEqual(g.remote.map((e) => e.id), ["gemini", "claude"]);
  assert.equal(isChoosable(ENGINES[0]), false);
  assert.deepEqual(defaultChoice(ENGINES), { engineId: "claude", modelId: "haiku" });
  const noClaude = ENGINES.map((e) => (e.id === "claude" ? { ...e, available: false } : e));
  assert.deepEqual(defaultChoice(noClaude), { engineId: "ollama", modelId: "qwen3.5:4b" });
  assert.equal(defaultChoice([ENGINES[0]]), null);
  assert.equal(resolveChoice(ENGINES, { engineId: "gemini", modelId: "x" }), null);
  assert.equal(resolveChoice(ENGINES, { engineId: "claude", modelId: "sonnet" }).model.label, "Sonnet");
});

test("choice keys survive model ids that contain a colon", async () => {
  const { choiceKey, parseChoice } = await load();
  const c = { engineId: "ollama", modelId: "qwen3.5:4b" };
  assert.deepEqual(parseChoice(choiceKey(c)), c);
  assert.equal(parseChoice("sem-separador"), null);
});

test("consent is only needed for remote engines and the run waits for it", async () => {
  const { canRun, consentText } = await load();
  const [, claude, ollama] = ENGINES;
  assert.equal(canRun(claude, false), false);
  assert.equal(canRun(claude, true), true);
  assert.equal(canRun(ollama, false), true);
  assert.equal(canRun(ENGINES[0], true), false);
  assert.equal(canRun(null, true), false);
  assert.match(consentText(claude), /enviado para Claude/);
  assert.match(consentText(claude), /nunca saem deste computador/);
});

test("estimate says only what the spike measured", async () => {
  const { estimate } = await load();
  const [, claude, ollama] = ENGINES;
  const twoHours = 2 * 3_600_000;
  assert.deepEqual(estimate(claude, claude.models[0], twoHours), { time: "cerca de 2 min", cost: "centavos" });
  assert.deepEqual(estimate(ollama, ollama.models[0], twoHours), { time: "cerca de 12 min", cost: "sem custo" });
  assert.deepEqual(estimate(claude, claude.models[1], twoHours), { time: "não medido", cost: "não medido" });
  assert.equal(estimate(claude, claude.models[0], 60_000).time, "cerca de 1 min");
});

test("score label and the reaction sentence", async () => {
  const { scoreLabel, reactionText } = await load();
  assert.deepEqual([9, 7, 5, 2].map((n) => scoreLabel(n).text), ["Forte", "Bom", "Médio", "Fraco"]);
  assert.equal(scoreLabel(7).tone, "hi");
  assert.equal(scoreLabel(3).tone, "lo");
  assert.equal(reactionText(mk(3_730_000, "forte", "grito")), "reação forte (grito ou risada) em 1:02:10");
});

test("previous and next reaction skip the one under the playhead and stop at the ends", async () => {
  const { nearestReaction } = await load();
  const list = [mk(10_000), mk(60_000), mk(120_000)];
  assert.equal(nearestReaction(list, 60_000, 1).atMs, 120_000);
  assert.equal(nearestReaction(list, 60_000, -1).atMs, 10_000);
  assert.equal(nearestReaction(list, 59_500, 1).atMs, 120_000);
  assert.equal(nearestReaction(list, 120_000, 1), null);
  assert.equal(nearestReaction(list, 10_000, -1), null);
  assert.equal(nearestReaction([], 0, 1), null);
});

test("visible markers keep the strongest of each slice and drop what is out of range", async () => {
  const { visibleMarkers } = await load();
  const list = [mk(1_000, "media"), mk(2_000, "forte"), mk(50_000, "media", "grito"), mk(200_000)];
  const out = visibleMarkers(list, 0, 100_000, 10);
  assert.deepEqual(out.map((m) => m.atMs), [2_000, 50_000]);
  assert.equal(visibleMarkers(list, 0, 100_000, 1).length, 1);
});

test("job result counts and the sentence after the list is reloaded", async () => {
  const { resultCounts, doneText, countLabel } = await load();
  assert.deepEqual(resultCounts({ kept: 5, leftOut: 3 }), { kept: 5, leftOut: 3 });
  assert.deepEqual(resultCounts({ kept: 5 }), { kept: 5, leftOut: null });
  assert.equal(resultCounts(undefined), null);
  assert.equal(countLabel(1), "1 sugestão");
  assert.equal(doneText(5, { leftOut: 3 }), "5 sugestões na lista. Revise cada uma. 3 ficaram de fora por nota baixa.");
  assert.equal(doneText(2, null), "2 sugestões na lista. Revise cada uma.");
});

test("refusals and failures become a title, a sentence and the offer to try another model", async () => {
  const { issueFor } = await load();
  const conn = issueFor("engine_unavailable", "", "Claude", "Faça login.");
  assert.match(conn.title, /Claude não está conectado/);
  assert.match(conn.text, /Nada foi enviado\. Faça login\./);
  assert.equal(conn.action, "other-model");
  assert.equal(issueFor("engine_timeout", "", "Claude · Haiku").action, "other-model");
  assert.match(issueFor("engine_timeout", "", "X").text, /5 min/);
  assert.equal(issueFor("no_transcription", "", "X").action, null);
  assert.match(issueFor("outro", "Falhou.", "X").text, /Falhou\. Nada foi adicionado/);
});

test("client: reactions, engines and suggest read the wrapped answers and tolerate missing parts", async () => {
  const { createVideoApi, VideoApiError } = await loadApi();
  const calls = [];
  const reply = (body, status = 200) => ({ ok: status < 300, status, json: async () => body });
  const api = createVideoApi("p", async (url, init) => {
    calls.push([url, init?.method ?? "GET", init?.body]);
    if (url.endsWith("/reactions")) return reply({ ok: true, reactions: { markers: [mk(5)] } });
    if (url.endsWith("/suggest/engines")) return reply({ ok: true });
    if (url.endsWith("/suggest")) return reply({ error: "sem consentimento", code: "consent_required" }, 400);
    return reply({});
  });
  assert.deepEqual(await api.reactions("v"), [mk(5)]);
  assert.deepEqual(await api.suggestEngines(), []);
  await assert.rejects(
    () => api.suggest("v", { engine: "claude", model: "haiku", count: 5, target: "reels", consent: false }),
    (e) => e instanceof VideoApiError && e.code === "consent_required",
  );
  assert.equal(calls[0][0], "/api/project/p/video/v/reactions");
  assert.equal(calls[1][0], "/api/video/suggest/engines");
  assert.equal(calls[2][0], "/api/project/p/video/v/suggest");
  assert.equal(JSON.parse(calls[2][2]).count, 5);
});
