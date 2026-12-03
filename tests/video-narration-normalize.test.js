// @ts-check
// EP-30.16: the narration is written the way it is spoken (pt-BR). Pure module, no Windows needed.
const test = require("node:test");
const assert = require("node:assert/strict");
const { cardinal, ordinal } = require("../ui/server/services/video-pt-numbers.service");
const { normalizeNarration, remapSpan, pronounceForSpeech } = require("../ui/server/services/video-narration-normalize.service");

const say = (/** @type {string} */ t) => normalizeNarration(t).text;

test("cardinal: round numbers, the e between parts, and gender", () => {
  const cases = /** @type {[number, string][]} */ ([[0, "zero"], [21, "vinte e um"], [100, "cem"], [101, "cento e um"], [1000, "mil"], [1100, "mil e cem"], [1101, "mil cento e um"],
    [2026, "dois mil e vinte e seis"], [100500, "cem mil e quinhentos"], [1200000, "um milhão e duzentos mil"], [2000001, "dois milhões e um"]]);
  for (const [n, words] of cases) assert.equal(cardinal(n), words, String(n));
  assert.equal(cardinal(2, true), "duas");
  assert.equal(cardinal(200, true), "duzentas");
  assert.equal(cardinal(2000, true), "duas mil");
  assert.throws(() => cardinal(-1), RangeError);
  assert.throws(() => cardinal(1.5), RangeError);
});

test("ordinal: units, tens and the feminine", () => {
  assert.equal(ordinal(1), "primeiro");
  assert.equal(ordinal(2, true), "segunda");
  assert.equal(ordinal(10), "décimo");
  assert.equal(ordinal(21), "vigésimo primeiro");
  assert.equal(ordinal(100), "centésimo");
});

test("numbers, percentages and currency", () => {
  assert.equal(say("Em 2026 foram 60% a mais."), "Em dois mil e vinte e seis foram sessenta por cento a mais.");
  assert.equal(say("Custa R$ 1.500,50 por mês."), "Custa mil e quinhentos reais e cinquenta centavos por mês.");
  assert.equal(say("Custa R$ 1 hoje."), "Custa um real hoje.");
  assert.equal(say("Ganhe R$ 2 milhões agora."), "Ganhe dois milhões de reais agora.");
  assert.equal(say("Subiu 10 % ontem."), "Subiu dez por cento ontem.");
  assert.equal(say("Mede 1,5 kg."), "Mede um vírgula cinco quilos.");
  assert.equal(say("Taxa de 0,05 hoje."), "Taxa de zero vírgula zero cinco hoje.");
});

test("numbers agree in gender with the plural feminine word that follows", () => {
  assert.equal(say("Tenho 2 ideias e 2 vídeos."), "Tenho duas ideias e dois vídeos.");
  assert.equal(say("Foram 21 mil pessoas."), "Foram vinte e um mil pessoas.");
  assert.equal(say("Mais 2 coisas."), "Mais duas coisas.");
  assert.equal(say("1 vídeo por dia"), "um vídeo por dia.");
});

test("times, units and ordinals", () => {
  assert.equal(say("Às 10h30 em ponto."), "Às dez e trinta em ponto.");
  assert.equal(say("Às 9:00 em ponto."), "Às nove horas em ponto.");
  assert.equal(say("Às 1h da manhã."), "Às uma hora da manhã.");
  assert.equal(say("Dura 60 s."), "Dura sessenta segundos.");
  assert.equal(say("Dura 1 min."), "Dura um minuto.");
  assert.equal(say("Corra 5km hoje."), "Corra cinco quilômetros hoje.");
  assert.equal(say("O 1º passo e a 2ª etapa."), "O primeiro passo e a segunda etapa.");
});

test("abbreviations and acronyms", () => {
  assert.equal(say("Dr. Silva usa IA p/ ganhar tempo."), "Doutor Silva usa i á para ganhar tempo.");
  assert.equal(say("Vc topa? Pq sim, tb."), "Você topa? Porque sim, também.");
  assert.equal(say("Livros, vídeos etc."), "Livros, vídeos etcétera.");
});

test("punctuation keeps the prosody: one mark per pause, a dash is a comma, a final stop is added", () => {
  assert.equal(say("Espere... agora vai!!"), "Espere. agora vai!");
  assert.equal(say("Sem editor — sem estresse"), "Sem editor, sem estresse.");
  assert.equal(say("Tudo certo?!"), "Tudo certo?");
  assert.equal(say("Já é uma frase completa."), "Já é uma frase completa.");
  assert.equal(say("(entre parênteses) assim"), "entre parênteses assim.");
});

test("text without anything to say is unchanged apart from the final stop; the result is deterministic", () => {
  const r = normalizeNarration("Você pode criar um vídeo hoje.");
  assert.equal(r.changed, false);
  assert.equal(r.text, "Você pode criar um vídeo hoje.");
  assert.deepEqual(normalizeNarration("Em 2026 foram 60%."), normalizeNarration("Em 2026 foram 60%."));
  assert.equal(normalizeNarration("").text, "");
});

test("remapSpan: a span follows the words when a number becomes several words", () => {
  const r = normalizeNarration("Em 2026 foram 60% a mais."); // Em(0) 2026(1..6) foram(7) 60%(8..10) a mais
  assert.deepEqual(r.map.slice(0, 4), [{ start: 0, count: 1 }, { start: 1, count: 6 }, { start: 7, count: 1 }, { start: 8, count: 3 }]);
  assert.deepEqual(remapSpan(r.map, [1, 1]), [1, 6]);
  assert.deepEqual(remapSpan(r.map, [3, 3]), [8, 10]);
  assert.deepEqual(remapSpan(r.map, [0, 2]), [0, 7]);
});

test("pronunciation is one word for one word and applies only to what is spoken", () => {
  const written = "O Harness cria o vídeo.";
  const spoken = pronounceForSpeech(written);
  assert.notEqual(spoken, written);
  assert.equal(spoken.split(" ").length, written.split(" ").length);
  assert.match(spoken, /Rárnes/);
  assert.equal(say(written), written, "the written narration keeps Harness");
  assert.equal(pronounceForSpeech("Harness."), "Rárnes.");
});
