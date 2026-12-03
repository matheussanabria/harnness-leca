// @ts-check
"use strict";
/**
 * Registry of the layout templates of video-scenes@2 (EP-30.17). The validator asks for names and slots; the compiler
 * asks for the template, the text zone, the flow and the background art.
 */
const { TEMPLATES, LEGACY_LAYOUT } = require("./templates");
const { textZone, slotWidth, flow } = require("./flow");
const { renderArt } = require("./art");

/** Formats the templates are drawn for; legacy scenes keep every format of video-scenes@1. */
const TEMPLATE_FORMATS = Object.freeze(["9:16"]);

/** @returns {string[]} template names an @2 scene may use (legacy-bands only comes from the @1 adapter) */
const layoutNames = () => Object.keys(TEMPLATES);

/** @param {string} name @returns {import("./templates").Template | null} */
const getLayout = (name) => (Object.prototype.hasOwnProperty.call(TEMPLATES, name) ? TEMPLATES[name] : null);

/** @param {string} name @returns {string[]} slots of a template, in stacking order */
const slotsOf = (name) => { const t = getLayout(name); return t ? Object.keys(t.slots) : []; };

module.exports = { layoutNames, getLayout, slotsOf, textZone, slotWidth, flow, renderArt, LEGACY_LAYOUT, TEMPLATE_FORMATS };
