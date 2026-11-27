// @ts-check
"use strict";
/**
 * Caption looks approved from the EP-27.06 prototype (2026-11-27): the three styles are all available and the user
 * picks one when generating. Pure data and validation, shared by the captions@1 validator, the CLI and the renderer.
 */
const { isObject, checkKeys } = require("./video-schema-common");

const STYLE_PRESETS = Object.freeze({
  yellow: "Palavra atual em amarelo, texto branco com sombra",
  box: "Caixa roxa atras da palavra atual",
  band: "Faixa escura atras do texto, palavra atual em azul (a mais legivel em qualquer fundo)",
});
const FONTS = Object.freeze({
  Montserrat: { weight: 800, google: true },
  Poppins: { weight: 700, google: true },
  "Segoe UI": { weight: 800, google: false },
});
const STYLE_DEFAULTS = Object.freeze({ font: "Montserrat", fontSize: 72, uppercase: false });
const MIN_FONT_SIZE = 52;
const MAX_FONT_SIZE = 104;

/**
 * @param {import("./video-schema-common").Issue[]} errors @param {unknown} style
 */
function checkStyle(errors, style) {
  if (!isObject(style)) {
    errors.push({ path: "style", code: "invalid_style", message: "style must be an object" });
    return;
  }
  checkKeys(errors, style, ["preset", "font", "fontSize", "uppercase"], "style");
  if (typeof style.preset !== "string" || !Object.hasOwn(STYLE_PRESETS, style.preset)) {
    errors.push({ path: "style.preset", code: "invalid_preset", message: `preset must be one of ${Object.keys(STYLE_PRESETS).join(", ")}` });
  }
  if (style.font !== undefined && !(typeof style.font === "string" && Object.hasOwn(FONTS, style.font))) {
    errors.push({ path: "style.font", code: "invalid_font", message: `font must be one of ${Object.keys(FONTS).join(", ")}` });
  }
  const size = style.fontSize;
  if (size !== undefined && !(typeof size === "number" && Number.isInteger(size) && size >= MIN_FONT_SIZE && size <= MAX_FONT_SIZE)) {
    errors.push({ path: "style.fontSize", code: "invalid_font_size", message: `fontSize must be an integer from ${MIN_FONT_SIZE} to ${MAX_FONT_SIZE}` });
  }
  if (style.uppercase !== undefined && typeof style.uppercase !== "boolean") {
    errors.push({ path: "style.uppercase", code: "invalid_uppercase", message: "uppercase must be a boolean" });
  }
}

module.exports = { STYLE_PRESETS, FONTS, STYLE_DEFAULTS, MIN_FONT_SIZE, MAX_FONT_SIZE, checkStyle };
