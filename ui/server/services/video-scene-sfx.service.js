// @ts-check
"use strict";
/**
 * Sound effects of one scene as the person edits them (EP-30.26): the whole list is replaced. Each cue is a known effect at a
 * time in ms inside the scene, or at an anchor that has a place to fall (the entry of the focal block or of a secondary one).
 * `word:<i>` needs word times that are not wired yet, so it is refused with the reason.
 */
const { hasEffect, EFFECT_NAMES } = require("./video-sfx.service");
const { compiledStatsOf, VideoScenesError } = require("./video-scenes-store.service");

/**
 * @param {string} projectDir @param {string} protoId @param {any} doc the stored video-scenes@2 @param {number} at index of the scene @param {unknown} list the new cues
 * @returns {{ name: string, at: number | string }[]} the cues to store
 */
function checkedSfx(projectDir, protoId, doc, at, list) {
  const bad = (/** @type {string} */ code, /** @type {string} */ message) => new VideoScenesError(422, code, message, {});
  if (!Array.isArray(list) || list.length > 12) throw bad("sfx_invalid", "Os efeitos devem ser uma lista de até 12 itens.");
  const stats = compiledStatsOf(projectDir, protoId, doc);
  const dur = stats ? stats.durs[at] : doc.scenes[at].dur;
  const entries = stats && stats.entries[at];
  return list.map((/** @type {any} */ cue, /** @type {number} */ i) => {
    const name = cue && cue.name;
    if (typeof name !== "string" || !hasEffect(name)) throw bad("sfx_unknown", `Efeito ${i + 1}: o som "${String(name)}" não existe. Disponíveis: ${EFFECT_NAMES.join(", ")}.`);
    const when = cue.at;
    if (Number.isInteger(when) && when >= 0 && when <= dur) return { name, at: when };
    if (Number.isInteger(when)) throw bad("sfx_time_invalid", `Efeito ${i + 1}: o instante deve ficar entre 0 e ${dur} ms, dentro da cena.`);
    if (when === "focal-in" && entries) return { name, at: when };
    const secondary = typeof when === "string" ? /^secondary-in:(\d+)$/.exec(when) : null;
    if (secondary && entries && entries.secondary[Number(secondary[1])] !== undefined) return { name, at: when };
    throw bad("sfx_anchor_unplaceable", `Efeito ${i + 1}: "${String(when)}" não tem onde cair nesta cena. Use um instante em ms.`);
  });
}

module.exports = { checkedSfx };
