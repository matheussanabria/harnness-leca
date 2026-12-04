// @ts-check
"use strict";
/**
 * Prompt rules that teach the agent to write video-scenes@2 (EP-30.17 F3b). The lists of layouts, slots, blocks, recipes,
 * transitions and intents are read from the same registries the validator uses, so the prompt cannot drift from the code.
 * The example document is data: a test validates and compiles it against its own approved script.
 */
const { layoutNames, slotsOf } = require("./video-layouts");
const { BLOCKS_V2 } = require("./video-blocks");
const { ICONS } = require("./video-blocks/v2-common");
const { RECIPES, isEntry, primaryNames, TRANSITIONS, HOLDS, EXITS } = require("./video-recipes");
const { EFFECT_NAMES } = require("./video-sfx.service");
const { INTENTS } = require("./video-script-v2.service");

/** One line per block: what it shows and its props (labels are free only in role label, up to 24 characters). */
const BLOCK_HINTS = Object.freeze({
  headline: "frase de abertura da cena (props: accentWords, style serif|sans, glow)",
  "key-phrase": "palavras-chave grandes em itálico (props: underline, highlight, tone)",
  "label-line": "uma linha de texto (props: font body|sans|mono, icon, strike para riscar, after)",
  "timer-ring": "número grande dentro de um anel que gira",
  counter: "número que rola até o valor do texto de tela (props: from, steps)",
  bar: "barra de progresso sem texto (props: from, to, sync count, size, tone)",
  "scene-cards": "fileira de cartões numerados sem texto (props: count 2 a 6)",
  pill: "pílula com ícone (props: icon, iconAfter, tone, font; role label aceita props.text até 24 caracteres)",
  "prompt-card": "cartão de app onde o texto de tela é digitado (props: header até 24 caracteres)",
  "toggle-card": "cartão com chave de aprovar, sem texto de tela (props: header, rows, label, stamp)",
  "comment-field": "campo de comentário onde a palavra é digitada",
  "icon-list": "tópicos com ícone que acendem na palavra falada (props: items, icons, at)",
  "file-window": "janela de editor com árvore de pastas ou linhas de arquivo (props: header, items, icons, depth 0 a 3, highlight, at)",
  "icon-flow": "nós com ícone ligados por setas (props: items, icons, dir row|column, arrows, at)",
  "icon-badge": "símbolo do assunto (props: icon; corner true para a marca pequena no canto)",
});

/** A two-scene example; the first line of each scene is the approved script line it was written from. */
const EXAMPLE_LINES = Object.freeze([
  { id: "abertura", intent: "hook", narration: "Quanto tempo você gasta para editar um vídeo de 20 segundos?", screen: [{ text: "Quanto tempo você gasta", span: [0, 3] }, { text: "20", span: [9, 9], role: "focal" }] },
  { id: "fim", intent: "cta", narration: "Comente HARNESS e receba o passo a passo.", screen: [{ text: "Comente", span: [0, 0] }, { text: "HARNESS", span: [1, 1], role: "focal" }] },
]);

/** @param {string} hash @returns {any} the example scenes, for a script with that hash */
function exampleScenes(hash) {
  return {
    schema: "video-scenes@2", title: "Exemplo", format: "9:16", fps: 30, style: "editorial", script_hash: hash,
    scenes: [
      { id: "abertura", intent: "hook", layout: "kinetic-question", background: "bg-a", dur: 3500,
        blocks: [{ type: "headline", role: "secondary", slot: "lead", screen: 0 }, { type: "timer-ring", role: "focal", slot: "focus", screen: 1 }],
        motion: { primary: "pop-overshoot", secondary: "mask-up", hold: "camera-drift" }, sfx: [{ name: "pop", at: "focal-in" }] },
      { id: "fim", intent: "cta", layout: "comment-cta", background: "bg-c", transition_in: "punch-zoom",
        blocks: [{ type: "headline", role: "secondary", slot: "lead", screen: 0 }, { type: "comment-field", role: "focal", slot: "focus", screen: 1 }],
        motion: { primary: "pop-overshoot" } },
    ],
  };
}

const ENTRY_NAMES = Object.keys(RECIPES).filter(isEntry);
const layouts = layoutNames().map((n) => `${n} (${slotsOf(n).join(", ")})`).join("; ");
const blocks = Object.keys(BLOCKS_V2).map((t) => `${t}${BLOCKS_V2[t].text === "none" ? " [sem texto de tela]" : ""}: ${/** @type {Record<string, string>} */ (BLOCK_HINTS)[t] || ""}`).join("\n  ");

const VIDEO_RULES_V2 = `Cenas (video-scenes@2): você escreve a INTENÇÃO, o layout, o papel de cada bloco e NOMES de receita de movimento; o sistema expande em animação. Nunca HTML, CSS nem trilhas.
Documento: {"schema":"video-scenes@2","title":"...","format":"9:16","fps":30,"style":"editorial","script_hash":"<hash do roteiro aprovado, está no contexto>","scenes":[...]}. O formato 9:16 é o único com layouts.
Cada cena (mesmo id e ordem do roteiro aprovado): {"id","intent","layout","background":"bg-a|bg-b|bg-c","dur"(opcional, ms de 1000 a 10000; sem dur vale o tempo de leitura da narração),"transition_in","blocks":[...],"motion":{"primary","secondary","hold","exit"},"sfx":[{"name","at"}]}.
- intent: a mesma da linha aprovada. Uma de: ${INTENTS.join(", ")}.
- layout e seus slots: ${layouts}.
- bloco: {"type","role","slot","screen":<índice em screen[] da linha aprovada>,"props":{...}}. role: exatamente UM bloco "focal" por cena; os outros "secondary", "label" ou "background". O texto na tela vem SEMPRE do roteiro aprovado por "screen"; props.text livre só existe em bloco de role "label" (até 24 caracteres). Blocos sem texto de tela não levam "screen".
  ${blocks}
- ILUSTRE A FALA: toda cena precisa de pelo menos um elemento que represente o que se diz (icon-list, file-window, icon-flow, icon-badge sem corner, cartões, barra, contador, anel); cena só com texto é recusada. Use o layout illustrated em TODAS as cenas, inclusive a última (comment-field no slot list): ele centraliza e empilha esses blocos (um por slot); repita o símbolo do assunto com icon-badge corner no slot badge. Em at vai o índice (a partir de 0) da palavra da narração de cada item; 12.5 é o meio da palavra 12; itens com o mesmo valor aparecem juntos. icons só desta lista: ${Object.keys(ICONS).join(", ")}.
- ABERTURA DE MÉTODO: se a pessoa pedir o assunto explicado por um método ou lista (5W2H, 3 passos), a primeira cena apresenta isso: a narração e o texto de tela focal dizem o assunto e o método (ex.: "O que é uma skill explicada com 5W2H"; o texto focal é a frase inteira, nunca uma versão encurtada como "Skill com 5W2H"), e um icon-list mostra as partes, acesas quando o método é falado (nunca troque essa abertura por um gancho). Isso vale já no roteiro proposto.
- Prefira 1 foco + até 3 blocos com texto; decoração (bar, scene-cards) não conta no limite.
- motion.primary (entrada do foco), uma de: ${primaryNames().join(", ")}. Não repita a mesma primária em 3 cenas seguidas; use pelo menos 6 receitas diferentes no vídeo. motion.secondary: uma entrada (${ENTRY_NAMES.join(", ")}) ou lista. hold: ${HOLDS.join(", ")}. exit: ${EXITS.join(", ")}. Sem motion, valem os padrões da intenção.
- transition_in (a partir da 2ª cena): ${TRANSITIONS.join(", ")}.
- sfx: {"name": um de ${EFFECT_NAMES.join(", ")}, "at": ms dentro da cena ou âncora focal-in, secondary-in:<n>, word:<i>}.
Exemplo (duas cenas de um roteiro aprovado com as linhas abertura e fim): ${JSON.stringify(exampleScenes("<hash>"))}
Se a gravação for recusada, o resultado lista cada erro com o caminho do campo: corrija SÓ o que foi listado e reenvie o documento inteiro. Nada é exportado sem a aprovação da pessoa.`;

module.exports = { VIDEO_RULES_V2, BLOCK_HINTS, EXAMPLE_LINES, exampleScenes };
