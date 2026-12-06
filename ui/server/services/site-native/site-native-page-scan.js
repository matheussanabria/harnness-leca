// @ts-check
"use strict";
// Static site to native import, step 2: functions that run INSIDE the page (Playwright `page.evaluate`), so each one
// must be self-contained. `scanInPage` finds the navigation controls, `imagesToBackgroundsInPage` prepares the DOM.

/**
 * Lists the clickable controls that can lead to another screen (internal links and buttons) with a stable key.
 * With `opts.map` it marks each known control with `data-dc-nav="<screen id>"`; with `opts.click` it clicks that key.
 * @param {{ map?: Record<string, string>, click?: string }} opts
 * @returns {Array<{ key: string, label: string, hash: string, rank?: boolean }>}
 */
function scanInPage(opts) {
  const DESTRUCTIVE = /(excluir|apagar|remover|deletar|delete|remove|limpar|resetar|zerar|sair|logout)/i;
  const counts = /** @type {Record<string, number>} */ ({});
  const out = [];
  for (const el of /** @type {any[]} */ ([...document.querySelectorAll("a[href], button, [role=button], [role=tab]")])) {
    if (el.disabled) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2 || getComputedStyle(el).visibility === "hidden") continue;
    const href = el.getAttribute("href") || "";
    if (href && !/^#/.test(href)) continue; // other pages and external links are not followed
    const hashLink = href.length > 1;
    const label0 = (el.getAttribute("aria-label") || el.textContent || "").trim();
    // Side effects stay in a throwaway browser, but destroying demo data would change the screens captured afterwards.
    if ((el.tagName === "BUTTON" && el.type === "submit" && el.closest("form")) || DESTRUCTIVE.test(label0)) continue;
    const label = (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40);
    const data = el.getAttributeNames().filter((n) => n.startsWith("data-") && n !== "data-dc-nav").map((n) => `${n}=${el.getAttribute(n)}`).join("&");
    const base = [el.tagName, href, data, label].join("|");
    counts[base] = (counts[base] || 0) + 1;
    const key = `${base}#${counts[base]}`;
    if (opts.click === key) { el.click(); return []; }
    if (opts.map && opts.map[key]) el.setAttribute("data-dc-nav", opts.map[key]);
    out.push({ key, label, hash: hashLink ? href.slice(1) : "", rank: hashLink || data.length > 0 });
  }
  return out;
}

/** What identifies a screen state: the route and the visible text. */
function signatureInPage() {
  const text = (document.body.innerText || "").replace(/\s+/g, " ").trim();
  return { hash: location.hash.slice(1), text, count: document.querySelectorAll("body *").length };
}

/**
 * `<img>` cannot take a CSS variable, and the sandbox only allows data: images, so each image becomes a box with a
 * background image (same size, object-fit as background-size). The URLs are replaced by data URIs on the server side.
 */
function imagesToBackgroundsInPage() {
  let n = 0;
  for (const img of /** @type {any[]} */ ([...document.querySelectorAll("img")])) {
    const src = img.currentSrc || img.src;
    if (!src || src.startsWith("data:")) continue;
    const rect = img.getBoundingClientRect();
    const cs = getComputedStyle(img);
    const box = document.createElement("div");
    if (img.className) box.setAttribute("class", img.className);
    box.setAttribute("role", "img");
    box.setAttribute("aria-label", img.alt || "");
    const size = cs.objectFit === "contain" ? "contain" : cs.objectFit === "fill" ? "100% 100%" : "cover";
    box.setAttribute("style", `display:${cs.display === "inline" ? "inline-block" : cs.display};width:${Math.round(rect.width)}px;max-width:100%;height:${Math.round(rect.height)}px;background:url("${src}") ${cs.objectPosition} / ${size} no-repeat`);
    img.replaceWith(box);
    n += 1;
  }
  return n;
}

module.exports = { scanInPage, signatureInPage, imagesToBackgroundsInPage };
