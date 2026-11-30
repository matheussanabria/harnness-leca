// @ts-check
"use strict";
/**
 * EP-28.10 round 2, mode R2-A (rules-audio-v2): reaction-driven, no model. Candidates are the audio reaction events;
 * the score is the reaction strength plus a small bonus for laughter, exclamations and strong words near the peak
 * (transcript, and the no-VAD text when present). The clip starts ~15 s before the peak (context) and ends ~20 s after.
 */
const fs = require("fs");
const path = require("path");
const { loadInput } = require("./sugestao-common");
const { OUT2, writeOut2, loadReactions, pickTop2, fmt } = require("./sugestao-r2-common");
const { eventScore } = require("./sugestao-nvad");

const LAUGH = /^(k{3,}|(ha){2,}h?|(he){2,}h?|rs+)[!?.,]*$/i;
const STRONG = new Set(["caramba", "porra", "nossa", "socorro", "loucura", "insano", "pqp", "caralho", "putz", "morri", "morreu", "cuidado", "meu", "deus"]);

const t0 = process.hrtime.bigint();
const input = loadInput();
const { events } = loadReactions();
const nf = path.join(OUT2, "nvad.json");
const extra = fs.existsSync(nf) ? JSON.parse(fs.readFileSync(nf, "utf8")).results.flatMap((w) => w.words) : [];
const words = [...input.words, ...extra];

const cands = events.filter((e) => e.strength === "forte").map((e) => {
  const s = (e.peakS - 15) * 1000, en = (e.peakS + 20) * 1000;
  let bonus = 0, laugh = 0, excl = 0, strong = 0;
  for (const w of words) {
    if (w.startMs < s || w.startMs > en) continue;
    const c = w.text.toLowerCase().replace(/[!?.,;:"()]/g, "");
    if (LAUGH.test(w.text)) laugh++;
    if (/!$/.test(w.text)) excl++;
    if (STRONG.has(c)) strong++;
  }
  bonus = Math.min(6, 2 * laugh + 0.5 * excl + strong);
  const parts = [`pico de +${Math.round(e.jumpDb)} dB por ${e.durS} s`];
  if (e.shoutLike) parts.push("timbre de grito ou risada provável");
  if (laugh) parts.push(`${laugh} risadas`);
  if (excl >= 2) parts.push(`${excl} exclamações`);
  if (strong) parts.push(`${strong} palavras fortes`);
  return { startMs: s, endMs: Math.max(en, (e.endS + 8) * 1000), score: eventScore(e) + bonus, reason: `Reação de áudio: ${parts.join(", ")}.` };
});
const clips = pickTop2(cands, input.durationMs);
const wallMs = Number(process.hrtime.bigint() - t0) / 1e6;
writeOut2("modo-rules-audio-v2.json", { mode: "rules-audio-v2", clips, wallMs: Math.round(wallMs), candidates: cands.length, usedNoVadWords: extra.length, tokens: null });
console.log(`rules-audio-v2: ${Math.round(wallMs)} ms, ${cands.length} candidates`);
for (const c of clips) console.log(`  ${fmt(c.startMs)}-${fmt(c.endMs)} ${c.score.toFixed(1)} ${c.reason}`);
