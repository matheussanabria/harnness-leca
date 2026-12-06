// Workflow editor (10 node types) and page rendering.
const flow = { sel:1, from:null, next:5,
  nodes:[ {id:1,type:"Gatilho",x:15,y:60}, {id:2,type:"Agente",x:170,y:60}, {id:3,type:"Aprovação",x:325,y:60}, {id:4,type:"Saída",x:480,y:60} ],
  edges:[[1,2],[2,3],[3,4]] };
const byId = id => flow.nodes.find(n => n.id === id);
function lines(){
  return flow.edges.map(([a,b]) => { const p=byId(a), q=byId(b); return `<path d="M${p.x+130} ${p.y+26} C${p.x+160} ${p.y+26} ${q.x-30} ${q.y+26} ${q.x} ${q.y+26}" fill="none" stroke="var(--accent)" stroke-width="2"/>`; }).join("");
}
function nodeConfig(n){
  if (!n) return "Selecione um nó.";
  const by = { "Áudio":select("Operação",["Narração (texto para voz)","Transcrição (voz para texto)","Música","Efeitos sonoros","Mixar com vídeo"]) + select("Voz ou motor",["Padrão do projeto","Outro"]) + `<label>Texto ou arquivo de entrada<textarea></textarea></label>`,
    "Vídeo":select("Operação",["Gerar","Cortar","Legendar","Renderizar"]) + select("Áudio",["Do nó de áudio","Original","Sem áudio"]), "Imagem":select("Operação",["Gerar","Editar"]),
    "Ferramenta MCP":select("Servidor",["harness-browser","outro MCP do projeto"]), "Navegador":`<label>Endereço permitido<input value="https://"></label>`, "Esperar":`<label>Minutos<input value="5"></label>`, "Gatilho":select("Tipo",["Manual","Agendado","Webhook"]), "Agente":select("Agente",AGENTS.map(a => a.name)), "LLM":select("Modelo",["Claude Code","Gemini"]),
    "Condição":`<label>Expressão<input value="resultado.aprovado = true"></label>`, "Aprovação":select("Quem aprova",["Eu"]), "Saída":select("Destino",["Caixa de entregas","Arquivo"]) };
  return `<h3>${n.type}</h3>${by[n.type] || `<label>Conteúdo<textarea></textarea></label>`}<button data-connect="${n.id}">Conectar a outro nó</button> <button data-remove="${n.id}">Remover</button>`;
}
function problems(){
  const out = [];
  if (!flow.nodes.some(n => n.type === "Gatilho")) out.push("falta um gatilho");
  if (!flow.nodes.some(n => n.type === "Saída")) out.push("falta uma saída");
  flow.nodes.filter(n => n.type !== "Gatilho" && !flow.edges.some(e => e[1] === n.id)).forEach(n => out.push(`${n.type} sem entrada`));
  return out;
}
function flowView(){
  return `<div class="row" style="margin-bottom:8px"><button data-check>Validar</button><button data-run>Executar teste</button><button data-say="Versão salva (simulação)">Publicar versão</button></div>
  <div class="flow"><div class="card">${Object.entries(NODES).map(([g,l]) => `<h3>${g}</h3>${l.map(t => `<button class="item" data-add="${t}">+ ${t}</button>`).join("")}`).join("")}</div>
  <div class="canvas"><svg>${lines()}</svg>${flow.nodes.map(n => `<button class="node" data-node="${n.id}" aria-pressed="${n.id===flow.sel}" style="left:${n.x}px;top:${n.y}px">${n.type}<small>nó ${n.id}</small></button>`).join("")}</div>
  <div class="card">${nodeConfig(byId(flow.sel))}</div></div>`;
}
function render(){
  const agents = state.mode === "Agentes", a = state.agent;
  $("mode").innerHTML = ["Agentes","Workflows"].map(m => toggle(m, m===state.mode, "data-mode")).join("");
  $("side").innerHTML = agents ? ["DAI","OpenBot"].map(o => `<h2>${o === "DAI" ? "Do DAI" : "Migrados do OpenBot"}</h2>` + AGENTS.map((x,i) => x.origin===o ? `<button class="item" aria-pressed="${x===a}" data-agent="${i}"><i class="fa-solid fa-circle" style="color:${x.color}"></i> ${x.name}</button>` : "").join("")).join("")
    : `<h2>Workflows</h2><button class="item" aria-pressed="true">Pauta semanal</button>`;
  $("head").innerHTML = agents ? `<h1>${esc(a.name)}</h1><span class="mute">${esc(a.description)}</span>` : "<h1>Pauta semanal</h1>";
  $("tabs").innerHTML = agents ? Object.keys(TABS).map(t => toggle(t, t===state.tab, "data-tab")).join("") : "";
  $("view").innerHTML = agents ? TABS[state.tab](a) : flowView();
}
const say = text => { $("msg").textContent = text; };
document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b || b.disabled) return;
  const d = b.dataset; say("");
  if (d.mode) state.mode = d.mode;
  else if (d.agent) { state.agent = AGENTS[d.agent]; state.level="L2"; state.rules=[...PRESETS.L2]; }
  else if (d.tab) state.tab = d.tab;
  else if (d.level) { state.level = d.level; state.rules = [...PRESETS[d.level]]; }
  else if (d.lesson) { state.lessons.splice(d.lesson,1); say("Decisão registrada (simulação)."); }
  else if (d.color) state.agent.color = d.color;
  else if ("newlink" in d) links(state.agent).push({ who:"Eu", kind:"entrega para", ok:"Perguntar" });
  else if (d.unlink) links(state.agent).splice(d.unlink,1);
  else if (d.drop) state.agent[d.drop].splice(d.i,1);
  else if (d.push) { const v = document.querySelector(`[data-new="${d.push}"]`).value.trim(); if (v) state.agent[d.push].push(v); }
  else if (d.runDetail) usage.open = usage.open === +d.runDetail ? null : +d.runDetail;
  else if (d.add) { flow.nodes.push({id:flow.next,type:d.add,x:15+(flow.next%4)*155,y:200+(flow.next%3)*90}); flow.sel = flow.next++; }
  else if (d.node) { const id=+d.node; if (flow.from && flow.from!==id && byId(id).type!=="Gatilho") { flow.edges.push([flow.from,id]); say("Conectado."); } flow.from=null; flow.sel=id; }
  else if (d.connect) { flow.from = +d.connect; say("Clique no nó de destino."); return; }
  else if (d.remove) { const id=+d.remove; flow.nodes = flow.nodes.filter(n => n.id!==id); flow.edges = flow.edges.filter(x => !x.includes(id)); flow.sel=null; }
  else if ("check" in d || "run" in d) { const p = problems(); say(p.length ? "Problemas: " + p.join("; ") : "run" in d ? "Execução de teste: parada no nó de aprovação (simulação)." : "Workflow válido."); return; }
  else if (d.say) { say(d.say + "."); return; }
  render();
});
document.addEventListener("input", e => { const k = e.target.dataset.key; if (k && typeof state.agent[k] === "string") state.agent[k] = e.target.value; });
document.addEventListener("change", e => {
  const el = e.target, d = el.dataset;
  if (d.rule) { state.rules[d.rule] = el.value; return; }
  if (d.slot) { const s = models(state.agent)[d.slot]; s[d.part] = el.value; if (d.part === "engine") s.model = s.effort = ""; }
  else if (d.link) links(state.agent)[d.link][d.part] = el.value;
  else if (d.filter) usage.filters[d.filter] = el.value;
  else if ("by" in d) usage.by = el.value;
  else if ("metric" in d) usage.metric = el.value;
  else if ("hex" in d && /^#[0-9a-f]{6}$/i.test(el.value)) state.agent.color = el.value;
  else return;
  render();
});
document.addEventListener("pointerdown", e => {
  const el = e.target.closest(".node"); if (!el) return;
  const n = byId(+el.dataset.node), sx = e.clientX - n.x, sy = e.clientY - n.y; let moved = false;
  const move = ev => { const x = Math.max(0, ev.clientX - sx), y = Math.max(0, ev.clientY - sy); if (!moved && Math.abs(x-n.x)+Math.abs(y-n.y) < 5) return; moved = true; n.x=x; n.y=y; el.style.left=x+"px"; el.style.top=y+"px"; document.querySelector(".canvas svg").innerHTML = lines(); };
  const up = () => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); };
  addEventListener("pointermove", move); addEventListener("pointerup", up);
});
render();
