// @ts-check
"use strict";
// DC to native import, step 2: runs INSIDE the rendered DC page (Playwright `page.evaluate`), so it must be
// self-contained. It turns the live `#dc-root` into a native screen: no runtime attributes, `p-N` pids,
// inline styles lifted into `rules`, navigation as `data-action="goto:<id>"`.

/**
 * @param {{ screenIds: string[], rootSelector?: string, pidStart?: number, dropSelectors?: string[], chromeWords?: string[] }} opts
 * @returns {{ html: string, rules: Array<{ pid: string, style: string }>, warnings: string[], interactions: string[], headStyles: string[], headLinks: string[], pidCount: number, navCount: number, navByLabel: number }}
 */
function extractScreenInPage(opts) {
  const warnings = [];
  const interactions = [];
  const live = /** @type {any} */ (opts.rootSelector ? document.querySelector(opts.rootSelector) : document.getElementById("dc-root"));
  if (!live) return { html: "", rules: [], warnings: [`Nothing to convert: ${opts.rootSelector || "#dc-root"} is missing.`], interactions, headStyles: [], headLinks: [], pidCount: 0, navCount: 0, navByLabel: 0 };

  // Form state lives in properties, not attributes: copy it to the live nodes before cloning.
  for (const el of live.querySelectorAll("input, textarea, select, details")) {
    if (el.tagName === "INPUT") {
      if (el.type === "checkbox" || el.type === "radio") { if (el.checked) el.setAttribute("checked", ""); else el.removeAttribute("checked"); }
      else if (el.value) el.setAttribute("value", el.value);
    } else if (el.tagName === "TEXTAREA") el.textContent = el.value;
    else if (el.tagName === "SELECT") for (const o of el.options) { if (o.selected) o.setAttribute("selected", ""); else o.removeAttribute("selected"); }
    else if (el.tagName === "DETAILS") { if (el.open) el.setAttribute("open", ""); else el.removeAttribute("open"); }
  }
  const root = /** @type {any} */ (live.cloneNode(true));

  // 1. Prototype chrome (device toggle, page switcher) is not part of the product screen.
  const words = opts.chromeWords || ["Desktop", "Mobile"];
  const chrome = [...root.querySelectorAll("*")].filter((el) => {
    const st = (el.getAttribute("style") || "").replace(/\s+/g, "");
    return st.includes("position:sticky") && words.every((w) => (el.textContent || "").includes(w));
  });
  const outermost = chrome.filter((el) => !chrome.some((o) => o !== el && o.contains(el)));
  outermost.forEach((el) => el.remove());
  for (const sel of opts.dropSelectors || []) root.querySelectorAll(sel).forEach((el) => el.remove());

  // 2. Runtime wrappers and non-visual nodes.
  root.querySelectorAll("script, style, link, template, x-dc, helmet, noscript").forEach((el) => el.remove());
  for (let guard = 0; guard < 50; guard += 1) {
    const wrappers = root.querySelectorAll(".sc-host, .sc-interp");
    if (!wrappers.length) break;
    for (const w of wrappers) w.replaceWith(...w.childNodes);
  }

  // 3. Video: the sandbox only allows `data:` media and small files; keep the poster.
  for (const v of [...root.querySelectorAll("video")]) {
    const poster = v.getAttribute("poster") || "";
    const div = document.createElement("div");
    div.setAttribute("data-media", "poster");
    const base = (v.getAttribute("style") || "").replace(/;?\s*$/, "");
    div.setAttribute("style", `${base}; background-image: url("${poster}"); background-size: cover; background-position: center;`);
    warnings.push("Video was not carried (poster only).");
    v.replaceWith(div);
  }

  // 4. Navigation and attributes.
  let navCount = 0;
  let navByLabel = 0;
  const known = new Set(opts.screenIds);
  // Menu items come from logic.js objects (onClick: nav[key]), invisible in the template: match by visible label.
  const fold = (t) => String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
  for (const el of root.querySelectorAll("*")) {
    const nav = el.getAttribute("data-dc-nav");
    if (nav) {
      if (known.has(nav)) {
        el.setAttribute("data-action", `goto:${nav}`);
        if (el.tagName === "A") el.setAttribute("href", "#");
        navCount += 1;
      } else warnings.push(`Navigation to unknown screen '${nav}' was dropped.`);
    } else if (!el.hasAttribute("data-action") && /^(BUTTON|A)$/.test(el.tagName) && known.has(fold(el.textContent || "")) && /cursor:\s*pointer/.test(el.getAttribute("style") || "")) {
      el.setAttribute("data-action", `goto:${fold(el.textContent)}`);
      if (el.tagName === "A") el.setAttribute("href", "#");
      navCount += 1;
      navByLabel += 1;
    } else if (!el.hasAttribute("data-action") && /cursor:\s*pointer/.test(el.getAttribute("style") || "") && /^(BUTTON|A|DIV|SPAN|LABEL|ARTICLE|LI)$/.test(el.tagName)) {
      interactions.push(`${el.tagName.toLowerCase()}: ${(el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40)}`);
    }
    for (const name of el.getAttributeNames()) {
      if (/^data-(dc|sc)-/.test(name) || ["data-pid", "data-locked", "data-props", "data-screen-label", "data-node-id"].includes(name)) el.removeAttribute(name);
    }
  }

  // 5. Pids and style lifting. The wrapper is p-1, like the screens the Atelier writes itself.
  const app = document.createElement("div");
  app.className = "dc-app";
  app.append(...root.childNodes);
  const rules = [];
  const all = [app, ...app.querySelectorAll("*")];
  let n = (opts.pidStart || 1) - 1; // numbering continues across screens: px-<pid> classes share one proto.css
  for (const el of all) {
    n += 1;
    const pid = `p-${n}`;
    el.setAttribute("data-pid", pid);
    const style = (el.getAttribute("style") || "").trim();
    if (style) {
      rules.push({ pid, style });
      el.removeAttribute("style");
      const cls = el.getAttribute("class");
      el.setAttribute("class", `${cls ? `${cls} ` : ""}px-${pid}`);
    }
  }

  const headStyles = [...document.querySelectorAll("style")]
    .filter((s) => !["protoCustomStyle", "harnessBridgeStyle"].includes(s.id) && !/^\s*x-dc\s*\{/.test(s.textContent || ""))
    .map((s) => s.textContent || "");
  const headLinks = [...document.querySelectorAll("link[href]")].filter((l) => /fonts\.googleapis\.com/.test(l.getAttribute("href") || "")).map((l) => l.outerHTML);
  return { html: app.outerHTML, rules, warnings, interactions, headStyles, headLinks, pidCount: n - ((opts.pidStart || 1) - 1), navCount, navByLabel };
}

module.exports = { extractScreenInPage };
