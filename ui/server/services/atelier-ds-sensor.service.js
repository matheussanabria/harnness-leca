// @ts-check
"use strict";
// EP-15.06: sensor run before an Atelier screen or style patch is written. Same contract as the screen guards:
// null when fine, otherwise a message the model can act on. Keeps free and paid engines at the same floor.

const CONTROL_RE = /<(\/?)(label|input|select|textarea)\b([^>]*)>/gi;
const NON_TEXT_INPUT = /\btype\s*=\s*["']?(hidden|checkbox|radio|submit|button|range|file|color)\b/i;
const HEX = /#[0-9a-f]{3,8}\b/i;
const HARD_FONT = /font-family\s*:(?![^;"']*var\()/i;

/** @param {string} attrs */
const hasClass = (attrs) => /\bclass\s*=\s*["'][^"']*\S/i.test(attrs);
/** @param {string} attrs */
const isField = (attrs) => /\bclass\s*=\s*["'][^"']*\bfield\b/i.test(attrs);

/** Form controls with no DS class and outside label.field render with browser defaults. */
function unstyledControls(/** @type {string} */ html) {
  let inField = false;
  const bad = new Set();
  for (const m of html.matchAll(CONTROL_RE)) {
    const [, closing, tag, attrs] = m;
    const name = tag.toLowerCase();
    if (name === "label") { inField = closing ? false : isField(attrs); continue; }
    if (closing || inField || hasClass(attrs)) continue;
    if (name === "input" && NON_TEXT_INPUT.test(attrs)) continue;
    bad.add(name);
  }
  return [...bad];
}

/** Hardcoded colour or font inside inline style="..." attributes. */
function inlineHardcodes(/** @type {string} */ html) {
  const found = new Set();
  for (const m of html.matchAll(/\bstyle\s*=\s*"([^"]*)"|\bstyle\s*=\s*'([^']*)'/gi)) {
    const css = m[1] || m[2] || "";
    if (HEX.test(css)) found.add("cor hexadecimal");
    if (HARD_FONT.test(css)) found.add("font-family fixa");
  }
  return [...found];
}

/**
 * @param {string} html screen fragment
 * @returns {string|null}
 */
function checkScreenAgainstDs(html) {
  const text = String(html || "");
  const problems = [];
  const controls = unstyledControls(text);
  if (controls.length) {
    problems.push(`controles sem a classe do Design System (${controls.join(", ")}): coloque-os dentro de <label class="field"> ou de um componente do kit, como no guia`);
  }
  const hard = inlineHardcodes(text);
  if (hard.length) problems.push(`style inline com ${hard.join(" e ")}: use var(--token) do Design System`);
  if (!problems.length) return null;
  return `Tela fora do Design System, nao gravada. Corrija e reenvie a tela inteira: ${problems.join("; ")}.`;
}

/** Strips :root{...} blocks, where brand tokens may carry literal colours. */
function withoutRootBlocks(/** @type {string} */ css) {
  return css.replace(/:root\s*\{[^}]*\}/gi, "");
}

/**
 * @param {string} css content of atelier_patch_styles
 * @returns {string|null}
 */
function checkStylesAgainstDs(css) {
  const rest = withoutRootBlocks(String(css || "")).replace(/\/\*[\s\S]*?\*\//g, "");
  const problems = [];
  if (HEX.test(rest.replace(/&#\d+;/g, ""))) problems.push("cor hexadecimal fora de :root");
  if (HARD_FONT.test(rest)) problems.push("font-family sem var(--font-*)");
  if (!problems.length) return null;
  return `Estilos fora do Design System, nao gravados (${problems.join("; ")}). Use var(--token); para a identidade da marca redefina so tokens dentro de :root{}.`;
}

module.exports = { checkScreenAgainstDs, checkStylesAgainstDs };
