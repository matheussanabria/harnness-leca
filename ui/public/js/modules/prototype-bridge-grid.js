// @ts-check
(() => {
  // Iframe bridge script: draws the layout grid of the video stage (columns, margins, safe bands, baseline) over the
  // screen when the Atelier asks (HARNESS_PROTO_GRID { on, grid }). The numbers come from the Atelier so they live in one place.
  if (typeof window === "undefined" || window === window.top || !document.body) return;

  const ID = "harnessGrid";

  /** @param {any} g @param {{ w: number, h: number }} stage @returns {string} the overlay HTML */
  function html(g, stage) {
    const colW = (stage.w - g.margin * 2 - g.gutter * (g.columns - 1)) / g.columns;
    const cols = Array.from({ length: g.columns }, (_, i) => `<i style="position:absolute;top:0;bottom:0;left:${g.margin + i * (colW + g.gutter)}px;width:${colW}px;background:rgba(56,189,248,.14)"></i>`).join("");
    const band = (/** @type {string} */ pos, /** @type {number} */ size) => `<i style="position:absolute;left:0;right:0;${pos}:0;height:${size}px;background:repeating-linear-gradient(135deg,rgba(248,113,113,.18) 0 8px,rgba(248,113,113,.05) 8px 16px)"></i>`;
    const base = `<i style="position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.05) 1px,transparent 1px);background-size:100% ${g.baseline * 8}px"></i>`;
    return `${base}${cols}${band("top", g.safeTop)}${band("bottom", g.safeBottom)}`;
  }

  /** @param {boolean} on @param {any} g */
  function show(on, g) {
    document.getElementById(ID)?.remove();
    if (!on || !g) return;
    const stage = { w: document.documentElement.scrollWidth || 1080, h: document.documentElement.scrollHeight || 1920 };
    const el = document.createElement("div");
    el.id = ID;
    el.setAttribute("aria-hidden", "true");
    el.style.cssText = `position:absolute;left:0;top:0;width:${stage.w}px;height:${stage.h}px;pointer-events:none;z-index:2147483646`;
    el.innerHTML = html(g, stage);
    document.body.appendChild(el);
  }

  window.addEventListener("message", (e) => {
    const d = e.data;
    if (d && d.type === "HARNESS_PROTO_GRID") show(d.on === true, d.grid);
  });
})();
