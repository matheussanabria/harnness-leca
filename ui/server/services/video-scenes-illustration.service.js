// @ts-check
"use strict";
/**
 * EP-30.21: every scene the agent writes shows something that stands for what is said, not only text. Checked where the
 * agent saves; videos already stored keep compiling.
 */
const ILLUSTRATIVE = new Set(["icon-list", "file-window", "icon-flow", "icon-badge", "scene-cards", "bar", "counter", "timer-ring", "prompt-card", "toggle-card", "comment-field"]);

/** @param {any} block */
const illustrates = (block) => Boolean(block) && ILLUSTRATIVE.has(block.type) && !(block.type === "icon-badge" && block.props && block.props.corner);

/** @param {any} doc @returns {string | null} the message for the agent, or null */
function illustrationProblem(doc) {
  if (!doc || doc.schema !== "video-scenes@2" || !Array.isArray(doc.scenes)) return null;
  const bare = doc.scenes.filter((/** @type {any} */ s) => s && Array.isArray(s.blocks) && !(s.motion && s.motion.primary === "legacy") && !s.blocks.some(illustrates));
  if (!bare.length) return null;
  return `Vídeo recusado, nada foi gravado: cena só com texto (${bare.map((/** @type {any} */ s) => s.id).join(", ")}). Acrescente um elemento que ilustre a fala: ${[...ILLUSTRATIVE].join(", ")} (a marca de canto não conta).`;
}

module.exports = { illustrationProblem, ILLUSTRATIVE };
