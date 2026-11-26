// Text helpers of the actions: the automatic quotes that Mermaid needs (the error the prototype of 21.04 showed:
// accents and special characters in a label), identifiers, and inserting lines while telling which lines changed.

/** Lines of a source without the trailing empty one. */
export function toLines(text: string): string[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  if (lines.at(-1) === "") lines.pop();
  return lines;
}

export const fromLines = (lines: readonly string[]): string => `${lines.join("\n")}\n`;

export const stripAccents = (text: string): string => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** One line, trimmed, runs of blanks collapsed, control characters removed. */
export const cleanSingleLine = (raw: string): string =>
  raw
    .replace(/\p{Cc}/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

/** A label in double quotes, so accents, spaces and punctuation are safe. `null` when nothing is left. */
export function quoteLabel(raw: string): string | null {
  const text = cleanSingleLine(raw).replace(/"/g, "#quot;");
  return text ? `"${text}"` : null;
}

/** Mermaid identifiers (ER entities, sequence participants) written plainly. */
export const isPlainId = (name: string): boolean => /^[A-Za-z_][\w-]*$/.test(name);

/** An entity name as it appears in the code: quoted when it has anything but letters, digits, `_` and `-`. */
export const entityToken = (name: string): string => (isPlainId(name) ? name : `"${name.replace(/"/g, "#quot;")}"`);

/** PascalCase ASCII id from a display name ("Servidor de autenticação" becomes ServidorDeAutenticacao), unique among `taken`. */
export function identifier(raw: string, taken: readonly string[]): string {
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
export function insertLines(
  lines: readonly string[],
  at: number,
  add: readonly string[],
): { lines: string[]; changed: number[] } {
  const out = [...lines.slice(0, at), ...add, ...lines.slice(at)];
  return { lines: out, changed: add.map((_, i) => at + i + 1) };
}

/** Index of the last line that satisfies `test`, or -1. */
export function lastIndexWhere(lines: readonly string[], test: (line: string) => boolean): number {
  for (let i = lines.length - 1; i >= 0; i -= 1) if (test(lines[i] as string)) return i;
  return -1;
}

/** Index of the line after the last content line (a trailing run of blank lines does not count). */
export function endOfContent(lines: readonly string[]): number {
  let end = lines.length;
  while (end > 0 && (lines[end - 1] as string).trim() === "") end -= 1;
  return end;
}

export const isHeaderOf = (line: string, header: RegExp): boolean => header.test(line.trim());
