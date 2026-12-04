// @ts-check
// The 20 s benchmark of Motion 2.0 (motion-2-quality-benchmark.md section 2) written as video-scenes@2 (EP-30.17, F3a):
// the same texts, layout and beats as the approved hand-made prototype (docs/features/video-do-zero/motion-2/prototipo),
// now produced by templates, recipes and the motion grammar. BENCHMARK_LINES is its video-script@2.
const { validateLinesV2, hashLinesV2 } = require("../../ui/server/services/video-script-v2.service");

const BENCHMARK_LINES = [
  { id: "abertura", intent: "hook", narration: "Quanto tempo você gasta para editar um vídeo de 20 segundos?", screen: [
    { text: "Quanto tempo você gasta", span: [0, 3] }, { text: "para editar um vídeo de", span: [4, 8] },
    { text: "20", span: [9, 9], role: "focal" }, { text: "segundos?", span: [10, 10] }] },
  { id: "pedido", intent: "demo", narration: "Com o Harness, basta pedir em uma frase: cria um vídeo de 20 segundos.", screen: [
    { text: "Com o Harness, basta pedir em", span: [0, 5] }, { text: "uma frase.", span: [6, 7], role: "focal" },
    { text: "cria um vídeo de 20 segundos", span: [8, 13] }] },
  { id: "roteiro", intent: "quantify", narration: "O agente escreve o roteiro e monta tudo em 2 minutos, e não em 4 horas como na mão.", screen: [
    { text: "O agente escreve o roteiro e monta tudo em", span: [0, 8] }, { text: "2 min", span: [9, 10], role: "focal" },
    { text: "na mão: 4 h", span: [14, 18] }, { text: "no Harness: 2 min", span: [9, 10] }] },
  { id: "aprovacao", intent: "demo", narration: "Você aprova com um toque e o vídeo exporta para o celular.", screen: [
    { text: "Você aprova com", span: [0, 2] }, { text: "um toque.", span: [3, 4], role: "focal" },
    { text: "exporta para o celular", span: [8, 11] }] },
  { id: "chamada", intent: "cta", narration: "Comente HARNESS e receba o passo a passo.", screen: [
    { text: "Comente", span: [0, 0] }, { text: "HARNESS", span: [1, 1], role: "focal" },
    { text: "e receba", span: [2, 3] }, { text: "o passo a passo", span: [4, 7] }] },
];

/** @param {string} scriptHash @returns {any} the benchmark as video-scenes@2 */
function benchmarkScenes(scriptHash) {
  return {
    schema: "video-scenes@2", title: "Vídeo de 20 segundos com o Harness", format: "9:16", fps: 30, style: "editorial", script_hash: scriptHash,
    scenes: [
      { id: "abertura", dur: 3500, intent: "hook", layout: "kinetic-question", background: "bg-a",
        blocks: [
          { type: "headline", role: "secondary", slot: "lead", screen: 0, props: { accentWords: ["gasta"] } },
          { type: "label-line", role: "secondary", slot: "sub", screen: 1 },
          { type: "timer-ring", role: "focal", slot: "focus", screen: 2 },
          { type: "key-phrase", role: "secondary", slot: "key", screen: 3, props: { underline: true, highlight: true } }],
        motion: { primary: "pop-overshoot", secondary: ["stagger-up", "mask-up", "tracking-in"], hold: "camera-drift" } },
      { id: "pedido", dur: 3000, intent: "demo", layout: "prompt-demo", background: "bg-b", transition_in: "flash-cut",
        blocks: [
          { type: "headline", role: "secondary", slot: "lead", screen: 0 },
          { type: "key-phrase", role: "focal", slot: "key", screen: 1, props: { underline: true } },
          { type: "prompt-card", role: "secondary", slot: "card", screen: 2, props: { header: "Atelier · novo vídeo" } }],
        motion: { primary: "pop-overshoot", secondary: "mask-up" } },
      { id: "roteiro", dur: 5500, intent: "quantify", layout: "counter-bar", background: "bg-c", transition_in: "scroll",
        blocks: [
          { type: "headline", role: "secondary", slot: "lead", screen: 0 },
          { type: "counter", role: "focal", slot: "focus", screen: 1, props: { from: "4 h", steps: ["3 h", "2 h", "1 h", "30 min", "10 min"] } },
          { type: "bar", role: "secondary", slot: "bar", props: { from: 1, to: 0.07, sync: "count", endTone: "accent" } },
          { type: "label-line", role: "secondary", slot: "compare-left", screen: 2, props: { strike: true } },
          { type: "scene-cards", role: "secondary", slot: "strip", props: { count: 5 } },
          { type: "label-line", role: "secondary", slot: "compare-right", screen: 3, props: { font: "sans", after: "count" } },
          { type: "pill", role: "label", slot: "label", props: { text: "5 cenas prontas", icon: "check", after: "fill" } }],
        motion: { primary: "count-up", secondary: "mask-up" } },
      { id: "aprovacao", dur: 4500, intent: "demo", layout: "approve-card", background: "bg-b", transition_in: "whip-pan",
        blocks: [
          { type: "headline", role: "secondary", slot: "lead", screen: 0 },
          { type: "key-phrase", role: "focal", slot: "key", screen: 1, props: { highlight: true } },
          { type: "toggle-card", role: "secondary", slot: "card", props: { header: "roteiro · 5 cenas · 20 s", rows: 4, label: "Aprovar", stamp: "APROVADO" } },
          { type: "label-line", role: "secondary", slot: "caption", screen: 2, props: { font: "sans", icon: "mobile-screen-button", after: "impact" } },
          { type: "bar", role: "secondary", slot: "bar", props: { from: 0, to: 1, size: "thin", tone: "accent" } },
          { type: "label-line", role: "label", slot: "meta", props: { text: "MP4 · 1080×1920 · 30 fps", font: "mono" } }],
        motion: { primary: "fade-up", secondary: "stagger-up" } },
      { id: "chamada", dur: 3500, intent: "cta", layout: "comment-cta", background: "bg-a", transition_in: "punch-zoom",
        blocks: [
          { type: "headline", role: "secondary", slot: "lead", screen: 0, props: { style: "serif", glow: true } },
          { type: "comment-field", role: "focal", slot: "focus", screen: 1 },
          { type: "label-line", role: "secondary", slot: "sub", screen: 2, props: { after: "impact" } },
          { type: "pill", role: "secondary", slot: "reward", screen: 3, props: { icon: "arrow-right", iconAfter: true, tone: "accent", font: "sans" } }],
        motion: { primary: "pop-overshoot", hold: "camera-drift" } },
    ],
  };
}

/**
 * The approval card says how many scenes and seconds the video has; after a re-timing (the narration needs more than 20 s)
 * it is derived from the scenes, not left at the benchmark numbers. Header label: up to 24 characters.
 * @param {any} doc a benchmark document with its final durations @returns {any} the same document
 */
function retitleApproval(doc) {
  const card = doc.scenes.flatMap((/** @type {any} */ s) => s.blocks).find((/** @type {any} */ b) => b.type === "toggle-card");
  if (card) card.props.header = `roteiro · ${doc.scenes.length} cenas · ${Math.round(doc.scenes.reduce((/** @type {number} */ n, /** @type {any} */ s) => n + s.dur, 0) / 1000)} s`;
  return doc;
}

/** @returns {{ script: any, doc: any }} the approved-script view (as read by toV2) and its scenes, without I/O */
function benchmark() {
  const lines = validateLinesV2(BENCHMARK_LINES);
  const script = { schema: "video-script@2", title: "Vídeo de 20 segundos", state: "approved", hash: hashLinesV2(lines), lines };
  return { script, doc: benchmarkScenes(script.hash) };
}

module.exports = { BENCHMARK_LINES, benchmarkScenes, benchmark, retitleApproval };
