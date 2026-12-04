// Markup of the agent Memory tab. Pure functions: every value from the server is escaped here.
export const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const LAYER = { dai: "DAI", global: "Global", project: "Projeto" };
const STATUS = { approved: "Aprovada", rejected: "Recusada" };
const day = (iso) => esc(String(iso || "").slice(0, 10));

function identity(a) {
  const skills = a.skills.length ? a.skills.map((s) => `<span class="ag-chip">${esc(s)}</span>`).join("") : '<span class="c-empty">sem skills no manifest</span>';
  return `<section class="c-card"><h3><i class="fa-solid fa-user-gear" aria-hidden="true"></i> ${esc(a.name || a.id)} <small>${esc(LAYER[a.layer])}</small></h3><p>${esc(a.description)}</p><p>${skills}</p></section>`;
}

function layers(a) {
  const craft = a.layer === "project"
    ? "<tr><td>Ofício do agente</td><td colspan=\"3\">Agente de projeto não tem ofício.</td></tr>"
    : `<tr><td>Ofício do agente</td><td>global/agents/${esc(a.id)}/memory/</td><td>só este agente, em todo projeto</td><td>você, ao aprovar a lição</td></tr>`;
  return `<h2>Onde cada memória fica</h2><div class="c-table-wrap"><table class="c-table ag-table">
    <thead><tr><th scope="col">Memória</th><th scope="col">Pasta</th><th scope="col">Quem lê</th><th scope="col">Quem grava</th></tr></thead><tbody>${craft}
    <tr><td>Agente no projeto</td><td>projects/&lt;slug&gt;/agents/${esc(a.id)}/memory/</td><td>só este agente, nesse projeto</td><td>o agente, pela linha de comando</td></tr>
    <tr><td>Projeto</td><td>projects/&lt;slug&gt;/memory/</td><td>todos os agentes e chats do projeto</td><td>tools/memory.js</td></tr>
    <tr><td>Global</td><td>global/memory/</td><td>todos</td><td>tools/memory.js</td></tr></tbody></table></div>`;
}

function pending(l) {
  const warn = l.warnsProjectName ? `<p class="ag-warn"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> O texto cita o projeto ${esc(l.project)}. Aprovada, ela valerá em outros projetos.</p>` : "";
  const replaces = l.replaces ? `<p class="ag-warn"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Aprovar substitui a lição atual de mesmo nome: ${esc(l.replaces)}</p>` : "";
  return `<article class="c-card ag-lesson" data-lesson="${esc(l.id)}"><h3>${esc(l.name)} <small>proposta em ${esc(l.project)}, ${day(l.proposedAt)}</small></h3>${warn}${replaces}
    <label>Lição<input data-field="description" maxlength="140" value="${esc(l.description)}"></label>
    <label>Detalhes<textarea data-field="body" rows="3">${esc(l.body)}</textarea></label>
    <div class="ag-actions"><button type="button" class="btn-row" data-decide="approve"><i class="fa-solid fa-check" aria-hidden="true"></i> Aprovar este texto</button>
    <button type="button" class="btn-row" data-decide="reject"><i class="fa-solid fa-xmark" aria-hidden="true"></i> Recusar</button></div></article>`;
}

const items = (list, empty) => (list.length
  ? `<ul class="ag-list">${list.map((i) => `<li><b>${esc(i.name)}</b> ${esc(i.description)}</li>`).join("")}</ul>`
  : `<p class="c-empty">${empty}</p>`);

function lessonsBlock(data) {
  if (data.agent.layer === "project") return "";
  const open = data.lessons.filter((l) => l.status === "pending");
  const done = data.lessons.filter((l) => l.status !== "pending");
  const history = done.length
    ? `<ul class="ag-list">${done.map((l) => `<li><span class="ag-chip">${STATUS[l.status] || esc(l.status)}</span> <b>${esc(l.name)}</b> ${esc((l.approved || l).description)} <small>de ${esc(l.project)}, ${day(l.decidedAt)}</small></li>`).join("")}</ul>`
    : '<p class="c-empty">Nenhuma lição decidida ainda.</p>';
  return `<h2>Lições pendentes (${open.length})</h2>${open.length ? open.map(pending).join("") : '<p class="c-empty">Nenhuma lição aguardando você.</p>'}
    <details class="c-card"><summary>Propor uma lição a partir deste projeto</summary><form id="agPropose">
      <label>Nome (minúsculas e hífens)<input name="name" required pattern="[a-z0-9]+(-[a-z0-9]+)*"></label>
      <label>Lição<input name="description" required maxlength="140"></label>
      <label>Detalhes<textarea name="body" rows="3"></textarea></label>
      <button type="submit" class="btn-row"><i class="fa-solid fa-plus" aria-hidden="true"></i> Propor</button></form></details>
    <h2>Ofício do agente</h2>${items(data.craft, "O agente ainda não leva nada para outros projetos.")}
    <h2>Decisões anteriores</h2>${history}`;
}

export function renderMemory(data) {
  return `${identity(data.agent)}${layers(data.agent)}${lessonsBlock(data)}<h2>Memória neste projeto</h2>${items(data.project, "Nada gravado neste projeto.")}`;
}
