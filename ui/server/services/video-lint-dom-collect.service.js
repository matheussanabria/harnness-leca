// @ts-check
"use strict";
/**
 * Browser side of the DOM lint (EP-30.17 F3b): reads what a scene of a video-scenes@2 screen really looks like at an
 * instant, and drives the sampling of a whole video through a screen opened by motion-export-capture (`measure` runs a function
 * in the page). Everything is measured on the rendered DOM, relative to the scene root, so a
 * scene that is sliding in or out for a transition is measured like any other. The rules are in video-lint-dom.service.js.
 */

/**
 * Runs in the page (serialised by Playwright, so it must not use anything from this module). Text boxes come from the
 * text nodes themselves (Range), so a text is measured where it is drawn, not where its container is.
 * Seeks first: the runtime sets the time of every animation at once, and reading a rect or a style recalculates it, so no
 * paint is waited for and a sample costs a few milliseconds.
 * @param {{ index: number, ms: number }} at scene index (the root is [data-pid="sc<index>"], its blocks [data-pid^="s<index>b"]) and the time to read
 * @returns {{ texts: any[], els: any[] } | null}
 */
function snapshotScene(at) {
  const { index } = at;
  /** @type {any} */ (window).__harnessMotion.seek(at.ms);
  const root = document.querySelector(`[data-pid="sc${index}"]`);
  if (!root) return null;
  // elementsFromPoint skips what has pointer-events: none (a card behind a text may have it): allow it while reading
  const hitStyle = document.createElement("style");
  hitStyle.textContent = "* { pointer-events: auto !important; }";
  document.head.appendChild(hitStyle);
  const R =root.getBoundingClientRect();
  const blockOf = (/** @type {Element | null} */ el) => {
    const hit = el && el.closest(`[data-pid^="s${index}b"]`);
    const m = hit ? /^s\d+b(\d+)/.exec(/** @type {string} */ (hit.getAttribute("data-pid"))) : null;
    return m ? { b: Number(m[1]), pid: /** @type {string} */ (hit && hit.getAttribute("data-pid")) } : null;
  };
  const r1 = (/** @type {number} */ n) => Math.round(n * 10) / 10;
  /** @type {any[]} */ const texts = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = (node.textContent || "").replace(/\s+/g, " ").trim();
    const el = node.parentElement;
    const block = blockOf(el);
    if (!text || !el || !block || el.tagName === "STYLE") continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const box = range.getBoundingClientRect();
    const cs = getComputedStyle(el);
    let op = 1;
    let visible = true;
    /** @type {string[]} */ const bg = [];
    /** @type {{ x0: number, y0: number, x1: number, y1: number }[]} */ const clips = [];
    // What is painted behind the text: the elements under its own at its centre, in paint order (a card is often a sibling
    // of its texts, not an ancestor); the ancestors' own backgrounds when the centre is out of the viewport
    const stack = document.elementsFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    const own = stack.indexOf(el);
    const behind = own >= 0 ? stack.slice(own) : []; // its own background included
    for (const under of behind) {
      const us = getComputedStyle(under);
      const drawn = us.backgroundImage !== "none" || ["IMG", "CANVAS", "VIDEO"].includes(under.tagName);
      const alpha = /^rgba?\(([^)]+)\)$/.exec(us.backgroundColor);
      const parts = alpha ? alpha[1].split(/[\s,/]+/).filter(Boolean) : [];
      const a0 = parts.length > 3 ? Number(parts[3]) : 1;
      const ur = under.getBoundingClientRect();
      if (drawn && us.webkitBackgroundClip !== "text" && a0 < 1 && ur.width * ur.height < R.width * R.height * 0.9) { bg.push("image"); continue; } // a gradient or picture smaller than the scene (a card): its colour is not known; the art that spans the scene is not a backdrop
      if (alpha && a0 > 0) { // a layer is as opaque as its own and its ancestors' opacity let it be
        let fade = 1;
        for (let a = /** @type {Element | null} */ (under); a; a = a.parentElement) { fade *= Number(getComputedStyle(a).opacity); if (a === root) break; }
        bg.push(fade < 0.999 ? `rgba(${parts[0]}, ${parts[1]}, ${parts[2]}, ${a0 * fade})` : us.backgroundColor);
      } else bg.push(us.backgroundColor);
    }
    for (let a = /** @type {Element | null} */ (el); a; a = a.parentElement) {
      const s = getComputedStyle(a);
      op *= Number(s.opacity);
      if (s.visibility === "hidden" || s.display === "none") visible = false;
      if (!behind.length) bg.push(s.backgroundColor);
      if (a !== root && (s.overflow !== "visible" || s.clipPath !== "none")) {
        const c = a.getBoundingClientRect();
        clips.push({ x0: c.left, y0: c.top, x1: c.right, y1: c.bottom });
      }
      if (a === root) break;
    }
    const area = Math.max(1, box.width * box.height);
    const cut = clips.reduce((rect, c) => ({ x0: Math.max(rect.x0, c.x0), y0: Math.max(rect.y0, c.y0), x1: Math.min(rect.x1, c.x1), y1: Math.min(rect.y1, c.y1) }), { x0: box.left, y0: box.top, x1: box.right, y1: box.bottom });
    const seen = Math.max(0, cut.x1 - cut.x0) * Math.max(0, cut.y1 - cut.y0);
    texts.push({ b: block.b, pid: block.pid, text: text.slice(0, 40), x: r1(box.left - R.left), y: r1(box.top - R.top), w: r1(box.width), h: r1(box.height), fs: Number.parseFloat(cs.fontSize), color: cs.color, bg, op: r1(op * 100) / 100, vis: visible && box.width > 1 && box.height > 1, seen: r1(Math.min(1, seen / area) * 100) / 100 });
  }
  /** @type {any[]} */ const els = [];
  for (const el of root.querySelectorAll(`[data-pid^="s${index}b"]`)) {
    const rect = el.getBoundingClientRect();
    const parent = el.parentElement && el.parentElement.closest("[data-pid]");
    const pr = parent ? parent.getBoundingClientRect() : R;
    const cs = getComputedStyle(el);
    const block = blockOf(el);
    const bgAlpha = /^rgba\(.*,\s*([\d.]+)\)$/.exec(cs.backgroundColor);
    const painted = (bgAlpha ? Number(bgAlpha[1]) > 0.05 : cs.backgroundColor !== "rgba(0, 0, 0, 0)") || ["svg", "IMG", "CANVAS"].includes(el.tagName) || (Number.parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== "none");
    let op = 1;
    for (let a = /** @type {Element | null} */ (el); a; a = a.parentElement) { op *= Number(getComputedStyle(a).opacity); if (a === root) break; }
    els.push({ b: block ? block.b : -1, pid: el.getAttribute("data-pid"), rx: r1(rect.left - pr.left), ry: r1(rect.top - pr.top), w: r1(rect.width), h: r1(rect.height), x: r1(rect.left - R.left), y: r1(rect.top - R.top), own: Number(cs.opacity), op: r1(op * 100) / 100, clip: cs.clipPath, painted });
  }
  hitStyle.remove();
  return { texts, els };
}

/**
 * Samples every scene of a video: one snapshot each `step` ms from the scene start to its end.
 * @param {{ measure: (fn: Function, arg: unknown) => Promise<any> }} screen from openScreen
 * @param {{ scenes: { id: string, start: number, dur: number }[], size: { w: number, h: number }, step?: number, check?: () => void }} spec check: throws when the export was cancelled, called before each scene
 * @returns {Promise<{ size: { w: number, h: number }, scenes: { path: string, id: string, dur: number, snaps: { t: number, texts: any[], els: any[] }[] }[] }>}
 */
async function collectVideoDom(screen, spec) {
  const step = spec.step || 100;
  const scenes = [];
  for (let i = 0; i < spec.scenes.length; i += 1) {
    const s = spec.scenes[i];
    if (spec.check) spec.check();
    /** @type {{ t: number, texts: any[], els: any[] }[]} */ const snaps = [];
    for (let t = 0; t < s.dur; t += step) {
      const snap = await screen.measure(snapshotScene, { index: i, ms: s.start + t });
      if (snap) snaps.push({ t, ...snap });
    }
    scenes.push({ path: `scenes[${i}]`, id: s.id, dur: s.dur, snaps });
  }
  return { size: spec.size, scenes };
}

class DomLintError extends Error {
  /** @param {{ path: string, code: string, message: string }[]} issues */
  constructor(issues) {
    super(`The rendered video has problems that would show in the file, nothing was exported: ${issues.slice(0, 6).map((i) => `${i.code} ${i.path}: ${i.message}`).join("; ")}${issues.length > 6 ? ` (+${issues.length - 6} more)` : ""}`);
    this.code = "lint_failed";
    this.issues = issues;
  }
}

/**
 * Collects and lints a video on a screen already open. @param {Parameters<typeof collectVideoDom>[0]} screen @param {Parameters<typeof collectVideoDom>[1]} spec
 * @returns {Promise<{ errors: { path: string, code: string, message: string }[], warnings: { path: string, code: string, message: string }[] }>}
 */
async function lintRenderedVideo(screen, spec) {
  return require("./video-lint-dom.service").lintDom(await collectVideoDom(screen, spec));
}

module.exports = { snapshotScene, collectVideoDom, lintRenderedVideo, DomLintError };
