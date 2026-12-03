// @ts-check
"use strict";
/**
 * Style profiles for videos created from scenes (ADR-023, EP-30.02).
 * A profile is a small set of tokens (3 backgrounds with text and accent colours, 3 fonts, a text scale and a safe
 * area) that scenes and blocks refer to by name. Presets are JSON files in ./video-style-presets.
 */
const fs = require("node:fs");
const path = require("node:path");

const PRESET_DIR = path.join(__dirname, "video-style-presets");
const BACKGROUND_TOKENS = ["bg-a", "bg-b", "bg-c"];
const MIN_TEXT_CONTRAST = 4.5; // WCAG AA, normal text
const MIN_ACCENT_CONTRAST = 3; // WCAG AA, large text: accent words are always set in the large display size
const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const ID_RE = /^[a-z][a-z0-9-]{0,23}$/;
/** Open-licence (SIL OFL) families the export can load from the font CDN it already allows. Keep this list short and reviewed. */
const OPEN_FONTS = new Set(["Fraunces", "Inter", "JetBrains Mono", "DM Serif Display", "Space Grotesk", "Archivo", "IBM Plex Mono", "Playfair Display", "Montserrat"]);
const FONT_ROLES = ["display", "body", "mono"];
const { checkFloor, checkSafeArea } = require("./video-style-layout.service");
const SCALE_LEVELS = ["small", "medium", "large"];

/** @typedef {{ path: string, code: string, message: string }} Issue */

/** @param {string} hex @returns {number} relative luminance (WCAG 2.x) */
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** @param {string} a @param {string} b @returns {number} contrast ratio from 1 to 21 */
function contrastRatio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** @param {unknown} v */
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/** @param {Issue[]} errors @param {unknown} bg @param {string} token */
function checkBackground(errors, bg, token) {
  const at = `backgrounds.${token}`;
  const colors = /** @type {Record<string, unknown>} */ (isObject(bg) ? bg : {});
  let colorsOk = true;
  for (const key of ["color", "text", "accent"]) {
    if (typeof colors[key] !== "string" || !HEX_RE.test(/** @type {string} */ (colors[key]))) {
      errors.push({ path: `${at}.${key}`, code: "color_invalid", message: `${key} must be a hex colour like #1C1B1A` });
      colorsOk = false;
    }
  }
  if (!colorsOk) return;
  const { color, text, accent } = /** @type {Record<string, string>} */ (colors);
  const textRatio = contrastRatio(color, text);
  if (textRatio < MIN_TEXT_CONTRAST) {
    errors.push({ path: `${at}.text`, code: "contrast_low", message: `text ${text} on ${color} has contrast ${textRatio.toFixed(2)}, below ${MIN_TEXT_CONTRAST}` });
  }
  const accentRatio = contrastRatio(color, accent);
  if (accentRatio < MIN_ACCENT_CONTRAST) {
    errors.push({ path: `${at}.accent`, code: "contrast_low", message: `accent ${accent} on ${color} has contrast ${accentRatio.toFixed(2)}, below ${MIN_ACCENT_CONTRAST}` });
  }
}

/** @param {Issue[]} errors @param {unknown} fonts */
function checkFonts(errors, fonts) {
  const f = /** @type {Record<string, any>} */ (isObject(fonts) ? fonts : {});
  for (const role of FONT_ROLES) {
    const font = f[role];
    const at = `fonts.${role}`;
    if (!isObject(font)) {
      errors.push({ path: at, code: "font_required", message: `${role} font is required` });
      continue;
    }
    if (!OPEN_FONTS.has(font.family)) {
      errors.push({ path: `${at}.family`, code: "font_not_open", message: `"${font.family}" is not in the list of open-licence fonts: ${[...OPEN_FONTS].join(", ")}` });
    }
    const w = font.weights;
    if (!Array.isArray(w) || w.length < 1 || w.length > 4 || !w.every((n) => Number.isInteger(n) && n >= 100 && n <= 900 && n % 100 === 0)) {
      errors.push({ path: `${at}.weights`, code: "weights_invalid", message: "weights must be 1 to 4 values from 100 to 900, in steps of 100" });
    }
  }
}

/** @param {Issue[]} errors @param {unknown} scale @param {unknown} safe */
function checkLayout(errors, scale, safe) {
  const s = /** @type {Record<string, any>} */ (isObject(scale) ? scale : {});
  const sizes = SCALE_LEVELS.map((k) => s[k]);
  if (!sizes.every((n) => Number.isInteger(n) && n >= 16 && n <= 400) || !(sizes[0] < sizes[1] && sizes[1] < sizes[2])) {
    errors.push({ path: "textScale", code: "scale_invalid", message: "textScale small < medium < large, integers from 16 to 400 (px at 1080 wide)" });
  }
  checkSafeArea(errors, safe);
}

/** @param {unknown} profile @returns {{ ok: boolean, errors: Issue[] }} */
function validateProfile(profile) {
  /** @type {Issue[]} */
  const errors = [];
  if (!isObject(profile)) return { ok: false, errors: [{ path: "", code: "profile_invalid", message: "profile must be an object" }] };
  const p = /** @type {Record<string, any>} */ (profile);
  if (typeof p.id !== "string" || !ID_RE.test(p.id)) errors.push({ path: "id", code: "id_invalid", message: "id must be lowercase letters, digits and dashes" });
  if (typeof p.name !== "string" || !p.name.trim() || p.name.length > 60) errors.push({ path: "name", code: "name_invalid", message: "name must be 1 to 60 characters" });
  const bgs = isObject(p.backgrounds) ? p.backgrounds : {};
  const names = Object.keys(bgs);
  if (names.length !== BACKGROUND_TOKENS.length || !BACKGROUND_TOKENS.every((t) => names.includes(t))) {
    errors.push({ path: "backgrounds", code: "backgrounds_invalid", message: `backgrounds must be exactly ${BACKGROUND_TOKENS.join(", ")}` });
  } else {
    for (const t of BACKGROUND_TOKENS) checkBackground(errors, bgs[t], t);
  }
  checkFonts(errors, p.fonts);
  checkLayout(errors, p.textScale, p.safeArea);
  checkFloor(errors, p.type, p.textScale);
  return { ok: errors.length === 0, errors };
}

/** @param {{ backgrounds: Record<string, unknown> }} profile @returns {string[]} tokens a scene may use as `background` */
const tokensOf = (profile) => Object.keys(profile.backgrounds);

/**
 * Google Fonts CSS URL built only from validated, open-licence families.
 * @param {any} profile
 * @param {{ italic?: boolean, weights?: Record<string, number[]> }} [opts] video-scenes@2 (EP-30.17) also loads the display
 *   italic and extra weights (mono 800); without opts the URL is the one of video-scenes@1, unchanged
 * @returns {string}
 */
function fontsCssUrl(profile, opts = {}) {
  const parts = FONT_ROLES.map((role) => {
    const { family, weights } = profile.fonts[role];
    const extra = (opts.weights && opts.weights[role]) || [];
    const list = [...new Set([...weights, ...extra])].filter((n) => Number.isInteger(n) && n >= 100 && n <= 900).sort((a, b) => a - b);
    if (opts.italic && role === "display") return `family=${family.replace(/ /g, "+")}:ital,wght@${[...list.map((w) => `0,${w}`), ...list.map((w) => `1,${w}`)].join(";")}`;
    return `family=${family.replace(/ /g, "+")}:wght@${list.join(";")}`;
  });
  return `https://fonts.googleapis.com/css2?${parts.join("&")}&display=swap`;
}

/** @param {string} id @returns {any | null} a validated preset, or null when it does not exist or is invalid */
function getProfile(id) {
  if (!ID_RE.test(id)) return null;
  const file = path.join(PRESET_DIR, `${id}.json`);
  if (!fs.existsSync(file)) return null;
  const profile = JSON.parse(fs.readFileSync(file, "utf8"));
  return validateProfile(profile).ok && profile.id === id ? profile : null;
}

/** @returns {string[]} ids of the presets on disk */
const listProfiles = () => fs.readdirSync(PRESET_DIR).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).sort();

module.exports = { validateProfile, contrastRatio, tokensOf, fontsCssUrl, getProfile, listProfiles, BACKGROUND_TOKENS, OPEN_FONTS };
