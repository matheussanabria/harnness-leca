// Language checks of the automatic review (EP-26.13), from the copy feedback on a published series: spelling,
// coherence, connotation and easy reading. Only what code can tell for sure is checked here; the rest goes to the chat
// review with the carousel-copy skill (module 04). Pure: no DOM.
import type { Finding } from "./review.ts";
import { htmlToText } from "./sanitize.ts";
import type { CarouselData, Slide } from "./types.ts";

export const LONG_SENTENCE_WORDS = 25;
/** Terms a small business owner may not know; each must be explained (or replaced) where it first appears. */
const JARGON = [
  "API",
  "prompt",
  "token",
  "deploy",
  "pipeline",
  "LLM",
  "5W2H",
  "framework",
  "backend",
  "frontend",
  "endpoint",
];
const ASKS: Array<[RegExp, string]> = [
  [/\bsalv[ea]\b|\bsalvar\b/i, "salvar"],
  [/\bcompartilh[ea]\b|\bcompartilhar\b|\bmand[ea] para\b/i, "compartilhar"],
  [/\bcoment[ea]\b|\bcomentar\b/i, "comentar"],
  // "Siga os 4 passos" is an instruction, not an ask: only following someone counts.
  [/\b(sig[ae]|seguir)\s+(o perfil|a página|a conta|o canal|@|nosso|nossa|a [A-ZÀ-Ú]|o [A-ZÀ-Ú])/, "seguir"],
  [/\bcham[ea] no\b|\bchamar no\b|\bwhatsapp\b/i, "chamar"],
  [/\blink na bio\b|\bclique\b|\bacesse\b/i, "link"],
];

const text = (html: string): string => htmlToText(html).replace(/\s+/g, " ").trim();
const all = (s: Slide): string =>
  [
    s.tag,
    s.titulo,
    s.texto,
    ...s.chips,
    ...s.blocos.flatMap((b) => [b.titulo, b.texto]),
    ...(s.elementos ?? []).map((e) => e.conteudo.texto ?? ""),
  ]
    .map(text)
    .join(" ");

/**
 * Explained when the term is followed by a parenthesis, a colon, "é"/"ou seja"/"que é", an apposition after a comma
 * ("tokens, pedaços de texto...", "Um LLM, a tecnologia...") or one word and a parenthesis ("tokens próprios (...)").
 */
const explained = (sentence: string, term: string): boolean =>
  // A lookahead instead of \b: in a non-unicode regex "é" is not a word character, so \b never matches after it.
  new RegExp(`${term}s?\\s*(\\(|:|,?\\s+(é|ou seja|que é|significa)(?=[\\s,.]|$))`, "i").test(sentence) ||
  new RegExp(`${term}s?(,\\s+\\S|\\s+\\S+\\s*\\()`, "i").test(sentence) ||
  // The term in parentheses right after its plain explanation: "a instrução enviada à IA (o prompt)".
  new RegExp(`\\S\\s*\\((o |a |os |as )?${term}s?\\)`, "i").test(sentence);

function slideLanguage(s: Slide, i: number): Finding[] {
  const out: Finding[] = [];
  const add = (code: string, message: string) => out.push({ slide: i, code, severity: "aviso", message });
  for (const field of [text(s.tag), text(s.titulo)]) {
    const word = /\b(o que|por que)\b(?=\s*(\(|\?|:|$))/i.exec(field)?.[1];
    if (word)
      add("acento-pergunta", `"${word}" sozinho leva acento: ${word.toLowerCase() === "o que" ? "O QUÊ" : "POR QUÊ"}.`);
  }
  const acronym = /\b([A-Z]{2,})'s\b/.exec(all(s));
  if (acronym) add("plural-sigla", `Plural de sigla não leva apóstrofo: "${acronym[1]}s", não "${acronym[1]}'s".`);
  for (const sentence of text(s.texto).split(/(?<=[.!?])\s+/)) {
    const words = sentence.split(/\s+/).filter(Boolean).length;
    if (words > LONG_SENTENCE_WORDS) {
      add("frase-longa", `Frase com ${words} palavras: divida em duas para ler rápido no celular.`);
      break;
    }
  }
  if (s.tipo === "cta") {
    const asks = ASKS.filter(([re]) => re.test(`${text(s.titulo)} ${text(s.texto)}`)).map(([, name]) => name);
    if (asks.length > 1)
      add("cta-varios-pedidos", `O CTA pede ${asks.length} coisas (${asks.join(", ")}): deixe um pedido só.`);
  }
  return out;
}

/** Jargon flagged once per carousel, on the slide where it first appears without an explanation. */
function jargonFindings(data: CarouselData): Finding[] {
  const out: Finding[] = [];
  for (const term of JARGON) {
    const re = new RegExp(`\\b${term}s?\\b`, "i");
    const at = data.slides.findIndex((s) => re.test(all(s)));
    if (at < 0) continue;
    const sentences = all(data.slides[at] as Slide).split(/(?<=[.!?])\s+/);
    if (sentences.some((x) => re.test(x) && explained(x, term))) continue;
    out.push({
      slide: at,
      code: "jargao",
      severity: "aviso",
      message: `"${term}" aparece aqui pela primeira vez sem explicação: explique em poucas palavras ou troque por uma palavra simples.`,
    });
  }
  return out;
}

export function languageFindings(data: CarouselData): Finding[] {
  return [...data.slides.flatMap((s, i) => slideLanguage(s, i)), ...jargonFindings(data)];
}
