// @ts-check
// Maps rendered DC elements back to their source tag in dc/template.html.
// The runtime builds the DOM, so ids only exist in the browser: before rendering we stamp each start tag
// with its ordinal (data-dc-src), and the same scan resolves that ordinal back to a source range.

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const TOKEN = /<!--[\s\S]*?-->|<(script|style)\b(?:"[^"]*"|'[^']*'|[^'">])*>[\s\S]*?<\/\1\s*>|<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g;

/** @param {string} html */
function scanElements(html) {
  /** @type {{index:number, tag:string, start:number, openEnd:number, end:number, closed:boolean, isVoid:boolean}[]} */
  const elements = [];
  /** @type {typeof elements} */
  const stack = [];
  for (const m of html.matchAll(TOKEN)) {
    if (!m[3]) continue;
    const tag = m[3].toLowerCase();
    const at = /** @type {number} */ (m.index);
    const stop = at + m[0].length;
    if (m[2]) {
      const i = stack.map((e) => e.tag).lastIndexOf(tag);
      if (i < 0) continue;
      stack[i].end = stop;
      stack[i].closed = true;
      stack.length = i;
      continue;
    }
    const isVoid = VOID.has(tag) || /\/\s*$/.test(m[4]);
    const el = { index: elements.length, tag, start: at, openEnd: stop, end: stop, closed: isVoid, isVoid };
    elements.push(el);
    if (!isVoid) stack.push(el);
  }
  return elements;
}

/** Control-flow and component tags never become DOM nodes of their own. */
const isDomTag = (/** @type {string} */ tag) => !/^(sc-|x-import$|dc-import$|helmet$)/.test(tag);

/** @param {string} html @returns {string} template with data-dc-src on every DOM tag (render only, never saved) */
function annotateSource(html) {
  let out = "";
  let last = 0;
  for (const el of scanElements(html)) {
    if (!isDomTag(el.tag)) continue;
    const at = el.start + 1 + el.tag.length;
    out += `${html.slice(last, at)} data-dc-src="${el.index}"`;
    last = at;
  }
  return out + html.slice(last);
}

/** @param {string} pid rendered id, "dc-s<ordinal>-<dom path>" @returns {number | null} */
function sourceIndexOf(pid) {
  const m = /^dc-s(\d+)(?:-[\d.]*)?$/.exec(String(pid || ""));
  return m ? Number(m[1]) : null;
}

/** @param {string} html @param {string} pid */
function locate(html, pid) {
  const index = sourceIndexOf(pid);
  if (index === null) {
    throw new Error(`Elemento '${pid}' sem referência ao código-fonte. Recarregue a pré-visualização e selecione de novo.`);
  }
  const el = scanElements(html)[index];
  if (!el || !el.closed) throw new Error(`Elemento '${pid}' não encontrado no template. Recarregue a pré-visualização.`);
  return el;
}

/** @param {any} proto */
const isDcProto = (proto) => proto?.metadata?.runtime === "dc";

/** @param {string} protoDir @param {{fs:any, path:any}} deps */
function readProto(protoDir, deps) {
  try {
    return JSON.parse(deps.fs.readFileSync(deps.path.join(protoDir, "proto.json"), "utf8"));
  } catch {
    return null;
  }
}

module.exports = { scanElements, annotateSource, sourceIndexOf, locate, isDcProto, readProto };
