// Inline HTML of slide text. Pure (no DOM), so it runs in Node tests and on untrusted input from the chat or an import.
// The output is rebuilt from scratch: every tag is written here with whitelisted attributes and all text is escaped,
// so nothing from the input reaches the page as markup. Kept: b, u, i, br and span with class "hl" or a safe color.

export const esc = (value: unknown): string =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string,
  );

/** Escapes text but keeps well-formed entities that contenteditable already wrote (`&amp;`, `&nbsp;`, `&#39;`). */
const escText = (text: string): string =>
  text
    .replace(/&(?!(?:[a-z]{2,8}|#\d{1,6}|#x[0-9a-f]{1,6});)/gi, "&amp;")
    .replace(/[<>"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

const SAFE_COLOR = /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\))$/i;
const DROP_WITH_CONTENT = new Set([
  "script",
  "style",
  "template",
  "iframe",
  "object",
  "svg",
  "math",
  "noscript",
  "textarea",
  "title",
]);
const SIMPLE: Record<string, string> = { b: "b", strong: "b", u: "u", i: "i", em: "i" };
const TOKEN = /<!--[\s\S]*?-->|<\/?([a-z][a-z0-9]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi;
const ATTR = /([a-z-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;

function attributes(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of raw.matchAll(ATTR)) out[(m[1] as string).toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? "";
  return out;
}

function safeColor(value: string | undefined): string {
  const v = String(value ?? "").trim();
  return SAFE_COLOR.test(v) ? v : "";
}

function spanOpen(attrs: Record<string, string>): string {
  const hl = /(^|\s)hl(\s|$)/.test(attrs.class ?? "");
  const color = safeColor(/(?:^|;)\s*color\s*:\s*([^;]+)/i.exec(attrs.style ?? "")?.[1] ?? attrs.color);
  if (!hl && !color) return "";
  return `<span${hl ? ' class="hl"' : ""}${color ? ` style="color:${color}"` : ""}>`;
}

/** Sanitizes inline HTML. Unknown tags are removed but their text is kept; script-like elements lose their content. */
export function sanitizeHtml(input: string): string {
  const html = String(input ?? "");
  const stack: string[] = [];
  let out = "";
  let last = 0;
  let skipUntil = "";
  for (const m of html.matchAll(TOKEN)) {
    const text = html.slice(last, m.index);
    last = (m.index as number) + m[0].length;
    if (!skipUntil) out += escText(text);
    const name = (m[1] ?? "").toLowerCase();
    if (!name) continue; // comment
    const closing = m[0][1] === "/";
    if (skipUntil) {
      if (closing && name === skipUntil) skipUntil = "";
      continue;
    }
    if (DROP_WITH_CONTENT.has(name)) {
      if (!closing && !m[0].endsWith("/>")) skipUntil = name;
      continue;
    }
    if (name === "br") {
      out += "<br>";
      continue;
    }
    if (name === "div" || name === "p") {
      if (!closing) out += "<br>";
      continue;
    }
    const tag = SIMPLE[name] ?? (name === "span" || name === "font" ? "span" : "");
    if (!tag) continue;
    if (closing) {
      const at = Math.max(stack.lastIndexOf(name), stack.lastIndexOf(`${name}-empty`));
      while (at !== -1 && stack.length > at) out += closeOf(stack.pop() as string);
      continue;
    }
    if (tag === "span") {
      // An unstyled span is dropped, but keeps a stack slot so its closing tag still pairs correctly.
      const open = spanOpen(attributes(m[2] ?? ""));
      stack.push(open ? name : `${name}-empty`);
      out += open;
      continue;
    }
    stack.push(name);
    out += `<${tag}>`;
  }
  if (!skipUntil) out += escText(html.slice(last));
  while (stack.length) {
    const top = stack.pop() as string;
    out += closeOf(top);
  }
  return out.replace(/^(<br>)+/, "");
}

function closeOf(entry: string): string {
  if (entry.endsWith("-empty")) return "";
  if (entry === "span" || entry === "font") return "</span>";
  const t = SIMPLE[entry];
  return t ? `</${t}>` : "";
}

/** `**bold**`, `*highlight*` and line breaks of a plain roteiro, escaped first. */
export function md2html(text: string): string {
  return esc(text)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/\*(.+?)\*/g, '<span class="hl">$1</span>')
    .replace(/\n/g, "<br>");
}

/** A roteiro field: markdown-ish text, or HTML when it already has tags. */
export function roteiroToHtml(value: unknown): string {
  if (value == null) return "";
  const text = String(value);
  return /<\w/.test(text) ? sanitizeHtml(text) : md2html(text);
}

/** Plain text of an HTML field, for prompts and file names. */
export function htmlToText(html: string): string {
  return String(html ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}
