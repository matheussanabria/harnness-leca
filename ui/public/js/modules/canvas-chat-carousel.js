// @ts-check
// Carousel side of the canvas chat (EP-26.01): prompt rules, `<carrossel>` block extraction and the starter document
// of a new carousel. canvas-chat-bridge.js delegates here for kind "carousel"; the island
// (ui/web/src/features/carousel/chatBridge.ts) parses and normalizes the JSON, so this module never trusts it.

const MAX_BLOCKS = 3;
const MAX_BLOCK_CHARS = 60000;
const FENCE_LINE = /^[ \t]*```[\w-]*[ \t]*$/gm;

/** Same rules the Carrossel MVP gave its writer agent, plus the block format. */
export const CAROUSEL_RULES = `Você está no editor de Carrosséis de Instagram do harness. Para criar ou reescrever o carrossel, responda com um bloco neste formato exato:
<carrossel mode="slides">
{"slides":[{"tipo":"capa","icone":"fa-code","titulo":"Gancho com *destaque*","texto":"Subtítulo"},{"tag":"PASSO 1","titulo":"Uma ideia por slide","texto":"Explique em até 220 caracteres."},{"titulo":"Três pontos","layout":"lista","blocos":[{"icone":"fa-check","titulo":"Primeiro","texto":"Detalhe"}]},{"tipo":"cta","titulo":"Salve para *depois*","texto":"Guarde este carrossel para consultar quando precisar."}]}
</carrossel>
O conteúdo é só JSON, sem cercas de código. Campos por slide: tipo (capa, conteudo, cta), titulo, texto, tag, icone (Font Awesome, ex.: "fa-code" ou "fa-regular fa-bookmark"), chips (lista curta), layout (lista, riscados, colunas, linha) com blocos [{icone, titulo, texto}].
Regras: 6 a 10 slides; slide 1 é capa com gancho forte (até 70 caracteres); um slide = uma ideia; título até 70 caracteres e texto até 220; destaque de 1 a 3 palavras por título com *asteriscos*; último slide é cta com UM pedido só (salvar, compartilhar ou comentar, não os três); sem emojis; português correto (acentos, crase, concordância), coerente entre os slides, sem ambiguidade nem conotação indesejada; frases curtas e termo técnico explicado na primeira vez em que aparece; nada de dados inventados: se citar número, diga a fonte no texto.
mode="slides" troca os slides e mantém a marca (perfil, cores, modelo). mode="replace" troca tudo e aceita também "meta": {"titulo","handle","marca","template" (brand, impacto, minimal, neon, ia, aurora),"formato" (3:4, 4:5, 1:1),"legenda"}; use replace só quando o usuário pedir outra marca, modelo ou formato. Para variações de gancho da capa, responda <carrossel mode="capas">{"capas":[{"angulo":"tempo","titulo":"...","texto":"..."}]}</carrossel> (até 5; não mexe nos slides).
Para ajustar um carrossel existente, devolva o carrossel inteiro já ajustado no bloco. Fora do bloco, explique em 1-2 frases o que foi feito. Para apenas conversar, responda sem o bloco.`;

export const CAROUSEL_REMINDER = `Lembrete do editor de Carrosséis: para criar ou alterar o carrossel, responda com um bloco <carrossel mode="slides|replace"> contendo só o JSON {"slides":[...]} (o carrossel inteiro), ou <carrossel mode="capas"> com {"capas":[...]} para variações de gancho, sem cercas de código; para só conversar, responda sem o bloco.`;

/** @param {string} body */
const unfence = (body) => body.replace(FENCE_LINE, "").trim();

/**
 * Extracts the <carrossel> blocks of an answer (at most 3, each capped); `mode` is "slides" (default), "replace" or
 * "capas" (hook variations of the cover, EP-26.06).
 * @param {string} fullText
 * @returns {Array<{ mode: "slides" | "replace" | "capas", body: string }>}
 */
export function extractCarouselBlocks(fullText) {
  const blocks = [];
  const pattern = /<\s*carrossel([^>]*)>([\s\S]*?)<\s*\/\s*carrossel\s*>/gi;
  for (const match of String(fullText || "").matchAll(pattern)) {
    if (blocks.length >= MAX_BLOCKS) break;
    const body = unfence(match[2]).slice(0, MAX_BLOCK_CHARS);
    const attr = /mode\s*=\s*"(replace|capas)"/i.exec(match[1]);
    const mode = attr ? /** @type {"replace" | "capas"} */ (attr[1].toLowerCase()) : "slides";
    if (body) blocks.push({ mode, body });
  }
  return blocks;
}

/** Prefill request from the carousel review panel (EP-26.05); same name as in ui/web/src/islands/canvas-carousel/useReview.ts. */
export const CHAT_PREFILL_EVENT = "harness:chat-prefill";
const PREFILL_MAX = 4000;

/**
 * Puts the text in the Studio chat composer (never sends it): the user reviews and presses Enter.
 * @param {Event} event
 * @param {Document} doc
 */
export function fillChatComposer(event, doc = document) {
  const detail = /** @type {CustomEvent} */ (event).detail;
  const text = detail && typeof detail.text === "string" ? detail.text.slice(0, PREFILL_MAX) : "";
  const input = /** @type {HTMLTextAreaElement | null} */ (doc.getElementById("studioChatInput"));
  if (!text || !input) return false;
  input.value = text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.focus();
  return true;
}

/**
 * Starter document of a new carousel. It is a stored document (schema carousel@1), so text fields are HTML.
 * @param {string} title
 */
export function carouselStarter(title) {
  const hl = (/** @type {string} */ text) => `<span class="hl">${text}</span>`;
  return {
    schema: "carousel@1",
    meta: { titulo: title, template: "brand", formato: "3:4", alternar: true, rodape: true },
    slides: [
      { tipo: "capa", titulo: `Seu título com ${hl("destaque")}`, texto: "Subtítulo da capa. Peça o roteiro no chat ao lado." },
      { tipo: "conteudo", titulo: `Um slide, ${hl("uma ideia")}`, texto: "Clique num texto para editar. Selecione palavras e use a estrela para destacar." },
      { tipo: "cta", titulo: `Salve para ${hl("depois")}`, texto: "Escolha um único pedido para o último slide." },
    ],
  };
}
