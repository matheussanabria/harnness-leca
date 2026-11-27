// @ts-check
// Chat manager rendering: the table of chats with a checkbox and, in the suggestions tab, the proposed destination.

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (/** @type {unknown} */ s) => String(s ?? "").replace(/[&<>"']/g, (c) => /** @type {Record<string,string>} */ (ENTITIES)[c] || c);

/** @param {string[]} slugs @param {string} [selected] @param {string} [skip] */
export const renderOptions = (slugs, selected = "", skip = "") =>
  slugs.filter((s) => s !== skip).map((s) => `<option value="${esc(s)}"${s === selected ? " selected" : ""}>${esc(s)}</option>`).join("");

/**
 * @param {{ file: string, title: string, agent: string, start: string, end: string, suggested?: string }[]} chats
 * @param {Set<string>} selected
 */
export function renderChats(chats, selected) {
  if (!chats.length) return '<p class="c-empty">Nenhuma conversa encontrada.</p>';
  const rows = chats.map((c) => {
    const when = (c.end || c.start || "").slice(0, 10);
    const hint = c.suggested ? `<span class="cv-sug"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> ${esc(c.suggested)}</span>` : "";
    const on = selected.has(c.file);
    return `<tr class="cv-row${on ? " is-selected" : ""}">
      <td><input type="checkbox" data-file="${esc(c.file)}" aria-label="Selecionar ${esc(c.title)}"${on ? " checked" : ""}></td>
      <td>${esc(when)}</td>
      <td class="cv-title">${esc(c.title)}<small>${esc(c.file)}</small></td>
      <td>${c.agent ? `<span class="cv-agent">${esc(c.agent)}</span>` : ""}</td>
      <td>${hint}</td></tr>`;
  }).join("");
  return `<table class="cv-table"><thead><tr><th><input type="checkbox" id="cvAll" aria-label="Selecionar todas"></th><th>Data</th><th>Conversa</th><th>Motor</th><th>Sugestão</th></tr></thead><tbody>${rows}</tbody></table>`;
}
