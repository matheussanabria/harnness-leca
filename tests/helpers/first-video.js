// @ts-check
// The first video made from scratch (EP-30.06, marco 1): "como o harness cria videos", 8 scenes, 35 s, silent.
// Own topic, own words. Only the five blocks of batch 1, the editorial preset and hard cuts with a background change.

const FIRST_VIDEO = {
  schema: "video-scenes@1", title: "Como o harness cria videos", format: "9:16", fps: 30, style: "editorial",
  scenes: [
    { id: "abertura", dur: 3500, background: "bg-a", blocks: [{ type: "kinetic-caption", props: { text: "um video do zero, sem editor", accentWords: ["zero"], slot: "center" } }] },
    { id: "pedido", dur: 4000, background: "bg-b", blocks: [
      { type: "chip", props: { title: "Voce pede", command: "cria um video sobre o harness", slot: "center" } },
      { type: "kinetic-caption", props: { text: "em uma frase", accentWords: ["frase"] } }] },
    { id: "roteiro", dur: 4500, background: "bg-c", blocks: [
      { type: "step-number", props: { number: "01" } },
      { type: "kinetic-caption", props: { text: "o agente propoe o roteiro", accentWords: ["roteiro"] } }] },
    { id: "aprovacao", dur: 4000, background: "bg-a", blocks: [
      { type: "step-number", props: { number: "02" } },
      { type: "kinetic-caption", props: { text: "voce aprova antes", accentWords: ["aprova"] } }] },
    { id: "cenas", dur: 5000, background: "bg-b", blocks: [
      { type: "step-number", props: { number: "03" } },
      { type: "prompt-typewriter", props: { text: "Cena por cena, com blocos animados e corte seco", tags: ["blocos", "cenas"] } },
      { type: "kinetic-caption", props: { text: "vira cena por cena", accentWords: ["cena"] } }] },
    { id: "player", dur: 4500, background: "bg-c", blocks: [{ type: "kinetic-caption", props: { text: "o player toca na hora", accentWords: ["toca"], slot: "center" } }] },
    { id: "exporta", dur: 4500, background: "bg-a", blocks: [
      { type: "step-number", props: { number: "04" } },
      { type: "kinetic-caption", props: { text: "exporta em mp4 vertical", accentWords: ["mp4"] } }] },
    { id: "chamada", dur: 5000, background: "bg-b", blocks: [
      { type: "kinetic-caption", props: { text: "quer ver por dentro?", accentWords: ["dentro"], slot: "top" } },
      { type: "cta-comment", props: { keyword: "harness", reward: "o passo a passo" } }] },
  ],
};

/** The script the agent proposes: one line per scene, the first text of each. */
const FIRST_VIDEO_LINES = FIRST_VIDEO.scenes.map((s) => {
  const props = /** @type {any} */ (s.blocks.find((b) => b.type === "kinetic-caption")?.props || s.blocks[0].props);
  return { id: s.id, text: String(props.text || props.title || props.keyword) };
});

module.exports = { FIRST_VIDEO, FIRST_VIDEO_LINES };
