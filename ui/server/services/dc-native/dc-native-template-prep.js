// @ts-check
"use strict";
// DC to native import, step 1: the DC runtime drops event handlers from the rendered DOM, so navigation clicks are
// marked in the template text before it renders. `onClick="{{ nav.estoque }}"` gains `data-dc-nav="estoque"`.

const NAV_HANDLER = /(\bonClick=(["']?)\{\{\s*nav\.([A-Za-z0-9_]+)\s*\}\}\2)/g;

/**
 * @param {string} html rendered sandbox page (template inlined) or a bare template
 * @returns {{ html: string, marked: number }}
 */
function markNavHandlers(html) {
  let marked = 0;
  const out = String(html).replace(NAV_HANDLER, (whole, _h, _q, id) => {
    marked += 1;
    return `data-dc-nav="${id}" ${whole}`;
  });
  return { html: out, marked };
}

module.exports = { markNavHandlers };
