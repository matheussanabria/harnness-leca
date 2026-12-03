// @ts-check
// A small valid video-scenes@1 document shared by the EP-30 compiler, store and player tests.

/** @param {Record<string, unknown>} [over] */
function sampleScenes(over = {}) {
  return {
    schema: "video-scenes@1", title: "Um video por dia", format: "9:16", fps: 30, style: "editorial",
    scenes: [
      { id: "abertura", dur: 3000, background: "bg-a", blocks: [{ type: "kinetic-caption", props: { text: "um video por dia pra voce postar", accentWords: ["postar"], slot: "center" } }] },
      { id: "passo-1", dur: 5000, background: "bg-c", blocks: [
        { type: "step-number", props: { number: "01" } },
        { type: "chip", props: { title: "Uma skill", command: "npx skills add exemplo", slot: "center" } },
        { type: "kinetic-caption", props: { text: "instala e pronto", accentWords: ["pronto"] } }] },
      { id: "passo-2", dur: 4000, background: "bg-b", blocks: [
        { type: "step-number", props: { number: "02" } },
        { type: "kinetic-caption", props: { text: "conecta suas contas", accentWords: ["contas"] } }] },
      { id: "passo-3", dur: 6000, background: "bg-a", blocks: [
        { type: "step-number", props: { number: "03" } },
        { type: "prompt-typewriter", props: { text: "Analisa o meu nicho e monta os videos da semana", tags: ["nicho", "roteiros"] } },
        { type: "kinetic-caption", props: { text: "escreve os videos", accentWords: ["videos"] } }] },
      { id: "chamada", dur: 5000, background: "bg-b", blocks: [
        { type: "kinetic-caption", props: { text: "quer o prompt?", accentWords: ["prompt"], slot: "top" } },
        { type: "cta-comment", props: { keyword: "maquina", reward: "prompt + passo a passo" } }] },
      { id: "fim", dur: 3000, background: "bg-c", blocks: [{ type: "kinetic-caption", props: { text: "e so isso", accentWords: ["isso"], slot: "center" } }] },
    ],
    ...over,
  };
}

module.exports = { sampleScenes };
