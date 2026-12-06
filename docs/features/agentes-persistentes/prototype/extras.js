// Model per engine, color and avatar, relations and memory locations.
const SWATCHES = ["#d97757","#ef4444","#f59e0b","#eab308","#84cc16","#10b981","#14b8a6","#06b6d4","#3b82f6","#6366f1","#8b5cf6","#d946ef","#ec4899","#64748b"];
const RELATIONS = ["pede ajuda a","entrega para","revisa o trabalho de","é revisado por","escala para","recebe pedidos de"];
const opt = (list, sel) => list.map(([v,l]) => `<option value="${esc(v)}" ${v===sel?"selected":""}>${esc(l)}</option>`).join("");
const models = a => a.models || (a.models = [["Claude Code"],["Codex"]].map(([engine]) => ({ engine, model:"", effort:"" })));
function modelSlot(a, i, title){
  const s = models(a)[i], e = ENGINES[s.engine] || { models:[], efforts:[] };
  const std = (id, list) => id ? `Padrão do motor (${(list.find(x => x[0]===id) || [0,id])[1]})` : "Padrão do motor";
  return card(title, `<label>Motor<select data-slot="${i}" data-part="engine">${opt(Object.keys(ENGINES).map(k => [k,k]), s.engine)}</select></label>
    <label>Modelo<select data-slot="${i}" data-part="model">${opt([["",std(e.def,e.models)], ...e.models], s.model)}</select></label>
    <label>Esforço<select data-slot="${i}" data-part="effort" ${e.efforts.length?"":"disabled"}>${opt([["", e.efforts.length ? std(e.defEffort,e.efforts) : "O motor não oferece"], ...e.efforts], s.effort)}</select></label>`);
}
const initials = n => n.split(/\s+/).map(w => w[0]).slice(0,2).join("").toUpperCase();
const appearance = a => card("Aparência", `<div class="row"><span class="avatar" style="background:${a.color}">${esc(initials(a.name))}</span><span class="mute">Avatar provisório. O padrão de imagens será definido depois (gerador do Google Flow).</span></div>
  <p class="mute">Cor do chat</p><div class="row">${SWATCHES.map(c => `<button class="swatch" style="background:${c}" data-color="${c}" aria-label="Cor ${c}" aria-pressed="${c===a.color}">${c===a.color?'<i class="fa-solid fa-check"></i>':""}</button>`).join("")}</div>
  <label>Código da cor<input data-hex value="${a.color}" maxlength="7"></label>`);
const links = a => a.links || (a.links = a.collaborators.map(id => ({ who:id, kind:"pede ajuda a", ok:"Perguntar" })));
function relations(a){
  const people = ["Eu","orchestrator","ux-ui-designer","backend-engineer","qa-engineer","software-architect",...AGENTS.filter(x => x!==a).map(x => x.id)];
  return `<div class="card scroll wide"><h3>Quem: relacionamentos</h3><table><tr><th>Relação</th><th>Com quem</th><th>Pode acionar sozinho?</th><th></th></tr>
    ${links(a).map((l,i) => `<tr><td><select data-link="${i}" data-part="kind">${opt(RELATIONS.map(r => [r,r]), l.kind)}</select></td><td><select data-link="${i}" data-part="who">${opt([...new Set([l.who,...people])].map(p => [p,p]), l.who)}</select></td>
    <td><select data-link="${i}" data-part="ok">${opt(["Permitir","Perguntar","Negar"].map(v => [v,v]), l.ok)}</select></td><td><button data-unlink="${i}">Remover</button></td></tr>`).join("")}</table>
    <button data-newlink>Adicionar relacionamento</button></div>`;
}
const places = a => card("Onde: domínios, ambientes e projetos", ["domain","env","projects"].map(k => {
  const list = a[k] || (a[k] = []), label = { domain:"Domínios", env:"Ambientes", projects:"Projetos liberados" }[k];
  return `<p>${label}<br>${list.map((x,i) => `<button class="chip" data-drop="${k}" data-i="${i}" title="Remover">${esc(x)} <i class="fa-solid fa-xmark"></i></button>`).join("")}</p><div class="row"><input data-new="${k}" placeholder="adicionar" style="width:170px"><button data-push="${k}">Adicionar</button></div>`;
}).join(""));
const memoryMap = a => `<div class="card scroll wide"><h3>Onde cada memória fica e quem lê</h3><table><tr><th>Memória</th><th>Arquivo</th><th>Quem lê</th><th>Quem grava</th></tr>
  <tr><td>Ofício do agente</td><td>global/agents/${a.id}/memory/</td><td>só este agente, em todo projeto</td><td>você, ao aprovar a lição</td></tr>
  <tr><td>Agente no projeto</td><td>projects/&lt;slug&gt;/agents/${a.id}/memory/</td><td>só este agente, nesse projeto</td><td>o agente sugere, a sessão grava</td></tr>
  <tr><td>Projeto (já existe)</td><td>projects/&lt;slug&gt;/memory/</td><td>todos os agentes e chats do projeto</td><td>tools/memory.js</td></tr>
  <tr><td>Global (já existe)</td><td>global/memory/</td><td>todos</td><td>tools/memory.js</td></tr></table>
  <p class="mute">As duas primeiras são propostas. Uma memória do agente no projeto pode ser compartilhada com o projeto, com sua aprovação.</p>
  <button data-say="Enviada para aprovação como memória do projeto">Compartilhar uma memória com o projeto</button></div>`;
