// Generated from ui/web/src/features/diagram/actions/text.ts by build-prototype.js. Do not edit.
window.__m = window.__m || {};
__m.text = (() => {
// Text helpers of the actions: the automatic quotes that Mermaid needs (the error the prototype of 21.04 showed:
// accents and special characters in a label), identifiers, and inserting lines while telling which lines changed.

/** Lines of a source without the trailing empty one. */
function toLines(text        )           {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  if (lines.at(-1) === "") lines.pop();
  return lines;
}

const fromLines = (lines                   )         => `${lines.join("\n")}\n`;

const stripAccents = (text        )         => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** One line, trimmed, runs of blanks collapsed, control characters removed. */
const cleanSingleLine = (raw        )         =>
  raw
    .replace(/\p{Cc}/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

/** A label in double quotes, so accents, spaces and punctuation are safe. `null` when nothing is left. */
function quoteLabel(raw        )                {
  const text = cleanSingleLine(raw).replace(/"/g, "#quot;");
  return text ? `"${text}"` : null;
}

/** Mermaid identifiers (ER entities, sequence participants) written plainly. */
const isPlainId = (name        )          => /^[A-Za-z_][\w-]*$/.test(name);

/** An entity name as it appears in the code: quoted when it has anything but letters, digits, `_` and `-`. */
const entityToken = (name        )         => (isPlainId(name) ? name : `"${name.replace(/"/g, "#quot;")}"`);

/** PascalCase ASCII id from a display name ("Servidor de autenticação" becomes ServidorDeAutenticacao), unique among `taken`. */
function identifier(raw        , taken                   )         {
  const words = stripAccents(cleanSingleLine(raw))
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean);
  const base = words.map((w) => w[0]?.toUpperCase() + w.slice(1)).join("") || "Item";
  const start = /^[0-9]/.test(base) ? `P${base}` : base;
  let id = start;
  for (let n = 2; taken.includes(id); n += 1) id = `${start}${n}`;
  return id;
}

/** Inserts `add` before line index `at`; reports the 1-based numbers the new lines have in the result. */
function insertLines(
  lines                   ,
  at        ,
  add                   ,
)                                         {
  const out = [...lines.slice(0, at), ...add, ...lines.slice(at)];
  return { lines: out, changed: add.map((_, i) => at + i + 1) };
}

/** Index of the last line that satisfies `test`, or -1. */
function lastIndexWhere(lines                   , test                           )         {
  for (let i = lines.length - 1; i >= 0; i -= 1) if (test(lines[i]          )) return i;
  return -1;
}

/** Index of the line after the last content line (a trailing run of blank lines does not count). */
function endOfContent(lines                   )         {
  let end = lines.length;
  while (end > 0 && (lines[end - 1]          ).trim() === "") end -= 1;
  return end;
}

const isHeaderOf = (line        , header        )          => header.test(line.trim());

return { toLines, fromLines, stripAccents, cleanSingleLine, quoteLabel, isPlainId, entityToken, identifier, insertLines, lastIndexWhere, endOfContent, isHeaderOf };
})();
