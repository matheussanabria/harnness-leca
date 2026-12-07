// @ts-check
// Jira wiki markup (what the Jira snapshot and the story documents carry) to the Markdown that `md()` renders.
// Covers what shows up in practice: bold, italic, inline code, headings, rules, links, mentions, attachments, images.
import { md } from "./markdown.js";

/** @param {string} text */
export function jiraToMarkdown(text) {
  if (!text) return "";
  /** @type {string[]} */
  const blocks = [];
  const keep = (/** @type {string} */ block) => `\u0002${blocks.push(block) - 1}\u0002`;
  let out = String(text).replace(/\r\n?/g, "\n")
    .replace(/\{code(?::[^}]*)?\}([\s\S]*?)\{code\}/g, (_, body) => keep(`\n\`\`\`\n${body.replace(/^\n|\n$/g, "")}\n\`\`\`\n`))
    .replace(/\{noformat\}([\s\S]*?)\{noformat\}/g, (_, body) => keep(`\n\`\`\`\n${body.replace(/^\n|\n$/g, "")}\n\`\`\`\n`))
    .replace(/\{quote\}([\s\S]*?)\{quote\}/g, (_, body) => `\n${body.trim().split("\n").map((line) => `> ${line}`).join("\n")}\n`)
    .replace(/\{\{([^}\n]+)\}\}/g, (_, code) => keep(`\`${code}\``));

  out = out
    .replace(/^h([1-6])\.\s+/gm, (_, level) => `${"#".repeat(Number(level))} `)
    .replace(/^----+\s*$/gm, "\n---\n")
    .replace(/\{\*\}([\s\S]*?)\{\*\}/g, "**$1**")
    .replace(/(^|[\s(])\*(?=\S)([^*\n]*?\S|\S)\*(?=$|[\s).,;:!?])/gm, "$1**$2**")
    .replace(/(^|[\s(])\+(?=\S)([^+\n]*?\S|\S)\+(?=$|[\s).,;:!?])/gm, "$1$2")
    .replace(/\[~([^\]\s]+)\]/g, "$1")
    .replace(/\[\^([^\]]+)\]/g, "arquivo anexado: $1")
    .replace(/!([^!\s|][^!\n|]*?)(?:\|[^!\n]*)?!/g, (_, name) => `(imagem: ${name})`)
    .replace(/\[([^\]|\n]+)\|(https?:\/\/[^\]\s]+)\]/g, "[$1]($2)")
    .replace(/^#\s+(?!#)/gm, "1. ");

  return out.replace(/\u0002(\d+)\u0002/g, (_, i) => blocks[Number(i)]);
}

/** Renders Jira wiki markup as the same HTML `md()` produces for Markdown. */
export const mdJira = (/** @type {string} */ text) => md(jiraToMarkdown(text));
