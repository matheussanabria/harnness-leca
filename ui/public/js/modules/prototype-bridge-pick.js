// @ts-check
(() => {
  // Iframe bridge script: picks the element the person means and draws its selection box.
  // A video stage has full-frame layers (flash, blobs, camera) that are transparent but still catch the click, and an
  // CSS outline on them is invisible; so the pick skips invisible and full-frame empty layers, and the box is an overlay
  // that follows the element while the video plays.
  if (typeof window === "undefined" || window === window.top || !document.body) return;

  const FULL = 0.9; // a layer covering this share of the stage on both sides is a backdrop, not content
  /** @type {Element | null} */
  let current = null;
  /** @type {HTMLElement | null} */
  let box = null;
  let raf = 0;

  /** @param {Element} el @returns {boolean} true when the element cannot be seen (own or inherited opacity, visibility, display) */
  function invisible(el) {
    for (let n = /** @type {Element | null} */ (el); n && n !== document.documentElement; n = n.parentElement) {
      const css = getComputedStyle(n);
      if (css.display === "none" || css.visibility === "hidden" || parseFloat(css.opacity) < 0.02) return true;
    }
    return false;
  }

  /** @param {Element} el @returns {boolean} true for an empty element that covers the whole stage */
  function backdrop(el) {
    const r = el.getBoundingClientRect();
    const w = document.documentElement.clientWidth || 1;
    const h = document.documentElement.clientHeight || 1;
    const stage = document.querySelector("[data-pid][style*='1920']");
    const sw = stage ? stage.getBoundingClientRect().width : w;
    const sh = stage ? stage.getBoundingClientRect().height : h;
    const covers = r.width >= sw * FULL && r.height >= sh * FULL;
    return covers && !(el.textContent || "").trim() && el.children.length === 0;
  }

  /** @param {MouseEvent} e @param {Element} fallback @returns {Element} the topmost visible, non-backdrop element with an id at the click */
  function pick(e, fallback) {
    if (typeof document.elementsFromPoint !== "function") return fallback;
    const stack = document.elementsFromPoint(e.clientX, e.clientY).filter((el) => el.matches("[data-node-id], [data-pid]") && el.id !== "harnessSelBox");
    const hit = stack.find((el) => !invisible(el) && !backdrop(el));
    return hit || stack.find((el) => !invisible(el)) || fallback;
  }

  function place() {
    if (!current || !box) return;
    if (!document.contains(current)) { clear(); return; }
    const r = current.getBoundingClientRect();
    Object.assign(box.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, display: "block" });
    raf = requestAnimationFrame(place);
  }

  /** @param {Element} el the selected element */
  function mark(el) {
    current = el;
    if (!box) {
      box = document.createElement("div");
      box.id = "harnessSelBox";
      box.setAttribute("aria-hidden", "true");
      box.style.cssText = "position:fixed;z-index:2147483647;pointer-events:none;outline:2px solid #2563eb;outline-offset:0;box-shadow:0 0 0 1px rgba(255,255,255,.65);display:none";
      document.body.appendChild(box);
    }
    cancelAnimationFrame(raf);
    place();
  }

  function clear() {
    current = null;
    cancelAnimationFrame(raf);
    if (box) box.style.display = "none";
  }

  window.addEventListener("message", (e) => { if (e.data && e.data.type === "HARNESS_PROTO_CLEAR_HIGHLIGHT") clear(); });
  const bridge = /** @type {any} */ (window).__harnessBridge || ((/** @type {any} */ (window)).__harnessBridge = {});
  bridge.pick = pick;
  bridge.mark = mark;
  bridge.unmark = clear;
})();
