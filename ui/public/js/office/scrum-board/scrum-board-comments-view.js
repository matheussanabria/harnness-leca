// @ts-check
// Comments of a story in the detail panel: the latest comment is open (it is what the PM last asked for), the rest are folded.
import { esc } from "../../shared/dom.js";
import { mdJira } from "../../shared/jira-markup.js";

/** @param {any} comment */
const author = (comment) => comment?.author?.displayName || comment?.author?.name || comment?.author || "Autor desconhecido";

/** @param {string | undefined} value */
function dateLabel(value) {
  const time = Date.parse(value || "");
  return Number.isNaN(time) ? "" : new Date(time).toLocaleDateString("pt-BR");
}

/** @param {any} comment @param {boolean} latest */
function commentHtml(comment, latest) {
  const when = dateLabel(comment?.updated || comment?.created);
  const body = typeof comment === "string" ? comment : comment?.body || comment?.content || "";
  return `<article class="sb-comment${latest ? " is-latest" : ""}"><header><i class="fa-solid fa-comment" aria-hidden="true"></i> <strong>${esc(String(author(comment)))}</strong>${when ? ` <span class="sb-note">${esc(when)}</span>` : ""}${latest ? ' <span class="sb-chip">ultimo</span>' : ""}</header><div class="sb-md">${mdJira(body)}</div></article>`;
}

/** @param {any[] | undefined} comments */
export function commentsHtml(comments) {
  const list = Array.isArray(comments) ? comments : [];
  if (!list.length) return "";
  const earlier = list.slice(0, -1).reverse();
  return `<h4>Comentarios (${list.length})</h4>${commentHtml(list[list.length - 1], true)}${earlier.length
    ? `<details class="sb-earlier"><summary>Ver ${earlier.length} comentario(s) anterior(es)</summary>${earlier.map((item) => commentHtml(item, false)).join("")}</details>`
    : ""}`;
}
